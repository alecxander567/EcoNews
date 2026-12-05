import { createSign } from 'node:crypto';

import type { PushDeliveryResult, PushMessage, PushProvider } from './push.types';

const TOKEN_ENDPOINT = 'https://oauth2.googleapis.com/token';
const FCM_SCOPE = 'https://www.googleapis.com/auth/firebase.messaging';
const TOKEN_REFRESH_MARGIN_MS = 60_000;

interface FcmConfig {
  projectId: string;
  clientEmail: string;
  privateKey: string;
}

function base64Url(value: string | Buffer): string {
  return Buffer.from(value)
    .toString('base64')
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/g, '');
}

function normalisePrivateKey(value: string): string {
  return value.includes('\\n') ? value.replace(/\\n/g, '\n') : value;
}

function isInvalidTokenError(errorCode: string | undefined): boolean {
  return (
    errorCode === 'UNREGISTERED' ||
    errorCode === 'INVALID_ARGUMENT' ||
    errorCode === 'SENDER_ID_MISMATCH'
  );
}

/**
 * Firebase Cloud Messaging HTTP v1 adapter. It signs a service-account
 * assertion with Node crypto instead of forcing an SDK into the backend.
 * Provider errors are returned per token so one bad device cannot fail a batch.
 */
export class FcmPushProvider implements PushProvider {
  readonly name = 'fcm';

  private accessToken: { value: string; expiresAt: number } | null = null;

  constructor(private readonly config: FcmConfig) {}

  isConfigured(): boolean {
    return Boolean(this.config.projectId && this.config.clientEmail && this.config.privateKey);
  }

  async send(messages: PushMessage[]): Promise<PushDeliveryResult[]> {
    if (messages.length === 0) {
      return [];
    }

    let accessToken: string;

    try {
      accessToken = await this.getAccessToken();
    } catch {
      return messages.map((message) => ({
        token: message.token,
        status: 'FAILED',
        errorCode: 'AUTH_FAILED',
      }));
    }

    return Promise.all(messages.map((message) => this.sendMessage(message, accessToken)));
  }

  private async sendMessage(
    message: PushMessage,
    accessToken: string,
  ): Promise<PushDeliveryResult> {
    try {
      const response = await fetch(
        `https://fcm.googleapis.com/v1/projects/${encodeURIComponent(
          this.config.projectId,
        )}/messages:send`,
        {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${accessToken}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            message: {
              token: message.token,
              notification: { title: message.title, body: message.body },
              data: message.data,
            },
          }),
        },
      );

      if (response.ok) {
        return { token: message.token, status: 'SENT' };
      }

      const errorCode = await readFcmErrorCode(response);
      return {
        token: message.token,
        status: 'FAILED',
        errorCode,
        invalidToken: isInvalidTokenError(errorCode),
      };
    } catch {
      return {
        token: message.token,
        status: 'FAILED',
        errorCode: 'NETWORK_ERROR',
      };
    }
  }

  private async getAccessToken(): Promise<string> {
    const now = Date.now();

    if (this.accessToken && this.accessToken.expiresAt > now) {
      return this.accessToken.value;
    }

    const issuedAt = Math.floor(now / 1000);
    const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
    const claims = base64Url(
      JSON.stringify({
        iss: this.config.clientEmail,
        scope: FCM_SCOPE,
        aud: TOKEN_ENDPOINT,
        iat: issuedAt,
        exp: issuedAt + 3600,
      }),
    );
    const unsigned = `${header}.${claims}`;
    const signature = createSign('RSA-SHA256')
      .update(unsigned)
      .sign(normalisePrivateKey(this.config.privateKey));
    const assertion = `${unsigned}.${base64Url(signature)}`;

    const response = await fetch(TOKEN_ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
        assertion,
      }).toString(),
    });

    if (!response.ok) {
      throw new Error('FCM service-account token exchange failed.');
    }

    const payload = (await response.json()) as {
      access_token?: unknown;
      expires_in?: unknown;
    };

    if (typeof payload.access_token !== 'string') {
      throw new Error('FCM service-account token response was malformed.');
    }

    const expiresIn = typeof payload.expires_in === 'number' ? payload.expires_in : 3600;

    this.accessToken = {
      value: payload.access_token,
      expiresAt: now + expiresIn * 1000 - TOKEN_REFRESH_MARGIN_MS,
    };

    return payload.access_token;
  }
}

async function readFcmErrorCode(response: Response): Promise<string> {
  const payload = (await response.json().catch(() => null)) as {
    error?: {
      status?: unknown;
      details?: { errorCode?: unknown }[];
    };
  } | null;

  const detailCode = payload?.error?.details?.find(
    (detail) => typeof detail.errorCode === 'string',
  )?.errorCode;

  if (typeof detailCode === 'string') {
    return detailCode;
  }

  if (typeof payload?.error?.status === 'string') {
    return payload.error.status;
  }

  return `HTTP_${response.status}`;
}
