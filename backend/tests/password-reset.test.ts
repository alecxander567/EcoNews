import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { resetEmailProvider, setEmailProvider } from '../src/infrastructure/email';
import type { EmailMessage, EmailProvider } from '../src/infrastructure/email/email.types';
import { prisma, resetDatabase } from './helpers/database';
import { API, app, defaultSignUp, login, refresh, signUp } from './helpers/http';

class RecordingEmailProvider implements EmailProvider {
  readonly name = 'recording';
  readonly sent: EmailMessage[] = [];
  status: 'SENT' | 'FAILED' = 'SENT';

  isConfigured(): boolean {
    return true;
  }

  async send(message: EmailMessage) {
    this.sent.push(message);
    return this.status === 'SENT'
      ? { status: 'SENT' as const, providerMessageId: 'test-message' }
      : { status: 'FAILED' as const, errorCode: 'BREVO_HTTP_500' };
  }
}

let provider: RecordingEmailProvider;

beforeEach(async () => {
  await resetDatabase();
  provider = new RecordingEmailProvider();
  setEmailProvider(provider);
});

afterEach(() => {
  resetEmailProvider();
});

function forgotPassword(email: string) {
  return request(app).post(`${API}/auth/forgot-password`).send({ email });
}

function verifyResetCode(email: string, code: string) {
  return request(app).post(`${API}/auth/verify-reset-code`).send({ email, code });
}

function resetPassword(token: string, password: string) {
  return request(app).post(`${API}/auth/reset-password`).send({ token, password });
}

function codeFromEmail(message: EmailMessage): string {
  const match = /\b(\d{6})\b/.exec(message.text);
  if (!match) {
    throw new Error('Password reset email did not contain a 6-digit code.');
  }
  return match[1];
}

async function requestCode(): Promise<string> {
  await forgotPassword(defaultSignUp.email);
  return codeFromEmail(provider.sent[provider.sent.length - 1]);
}

describe('POST /api/v1/auth/forgot-password', () => {
  it('returns a generic response and sends nothing for an unknown email', async () => {
    const response = await forgotPassword('nobody@example.com');

    expect(response.status).toBe(202);
    expect(response.body.data.message).toMatch(/if an account exists/i);
    expect(provider.sent).toHaveLength(0);
    expect(await prisma.passwordResetCode.count()).toBe(0);
  });

  it('emails a 6-digit code and stores only a keyed hash', async () => {
    await signUp();

    const response = await forgotPassword(' Reader@Example.com ');

    expect(response.status).toBe(202);
    expect(provider.sent).toHaveLength(1);

    const [message] = provider.sent;
    expect(message.to).toBe(defaultSignUp.email);
    expect(message.subject).toBe('Your EcoNews password reset code');
    expect(message.text).toMatch(/\b\d{6}\b/);
    expect(message.html).toMatch(/\b\d{6}\b/);
    expect(JSON.stringify(response.body)).not.toMatch(/\d{6}/);

    const code = codeFromEmail(message);
    const stored = await prisma.passwordResetCode.findMany();

    expect(stored).toHaveLength(1);
    expect(stored[0].codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(stored[0].codeHash).not.toBe(code);
    expect(stored[0].attempts).toBe(0);
    expect(stored[0].verifiedAt).toBeNull();
    const minutes = (stored[0].expiresAt.getTime() - Date.now()) / 60_000;
    expect(minutes).toBeGreaterThan(8);
    expect(minutes).toBeLessThanOrEqual(10);
  });

  it('still returns the generic response when delivery fails', async () => {
    await signUp();
    provider.status = 'FAILED';

    const response = await forgotPassword(defaultSignUp.email);

    expect(response.status).toBe(202);
    expect(response.body.data.message).toMatch(/if an account exists/i);
  });
});

describe('POST /api/v1/auth/verify-reset-code', () => {
  it('rejects a wrong code and counts the attempt', async () => {
    await signUp();
    await requestCode();

    const response = await verifyResetCode(defaultSignUp.email, '000000');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_RESET_CODE');
    expect((await prisma.passwordResetCode.findFirst())?.attempts).toBe(1);
  });

  it('rejects an unknown email with the same error', async () => {
    const response = await verifyResetCode('nobody@example.com', '123456');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_RESET_CODE');
  });

  it('invalidates the code after five wrong attempts', async () => {
    await signUp();
    const code = await requestCode();

    for (let attempt = 0; attempt < 5; attempt += 1) {
      await verifyResetCode(defaultSignUp.email, attempt === 4 ? code : '000000');
    }

    expect((await verifyResetCode(defaultSignUp.email, code)).status).toBe(400);
  });

  it('rejects an expired code', async () => {
    await signUp();
    const code = await requestCode();

    await prisma.passwordResetCode.updateMany({
      data: { expiresAt: new Date(Date.now() - 60_000) },
    });

    expect((await verifyResetCode(defaultSignUp.email, code)).status).toBe(400);
  });

  it('issues a reset ticket for the correct code', async () => {
    await signUp();
    const code = await requestCode();

    const response = await verifyResetCode(defaultSignUp.email, code);

    expect(response.status).toBe(200);
    expect(response.body.data.resetToken).toEqual(expect.any(String));
    expect(response.body.data.expiresInSeconds).toBe(600);
    expect((await verifyResetCode(defaultSignUp.email, code)).status).toBe(400);
  });

  it('rejects a malformed code before touching the database', async () => {
    const response = await verifyResetCode(defaultSignUp.email, '12ab56');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /api/v1/auth/reset-password', () => {
  it('changes the password, revokes sessions, and cannot be replayed', async () => {
    const signUpResponse = await signUp();
    const oldRefreshToken = signUpResponse.body.data.tokens.refreshToken as string;

    const code = await requestCode();
    const verifyResponse = await verifyResetCode(defaultSignUp.email, code);
    const resetToken = verifyResponse.body.data.resetToken as string;

    const response = await resetPassword(resetToken, 'NewPassword456!');
    expect(response.status).toBe(204);

    expect(
      (await login({ email: defaultSignUp.email, password: defaultSignUp.password })).status,
    ).toBe(401);
    expect((await login({ email: defaultSignUp.email, password: 'NewPassword456!' })).status).toBe(
      200,
    );
    expect((await refresh(oldRefreshToken)).status).toBe(401);

    const stored = await prisma.passwordResetCode.findFirst();
    expect(stored?.usedAt).not.toBeNull();

    expect((await resetPassword(resetToken, 'AnotherPassword789!')).status).toBe(400);
  });

  it('rejects an unknown ticket and a too-short password', async () => {
    await signUp();

    expect((await resetPassword('a'.repeat(43), 'NewPassword456!')).status).toBe(400);

    const code = await requestCode();
    const verifyResponse = await verifyResetCode(defaultSignUp.email, code);
    const resetToken = verifyResponse.body.data.resetToken as string;
    const response = await resetPassword(resetToken, 'short');

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });

  it('invalidates an earlier code when a new one is requested', async () => {
    await signUp();
    const firstCode = await requestCode();
    const secondCode = await requestCode();

    expect((await verifyResetCode(defaultSignUp.email, firstCode)).status).toBe(400);
    expect((await verifyResetCode(defaultSignUp.email, secondCode)).status).toBe(200);
  });
});
