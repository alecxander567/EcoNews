import { env } from '../../config/env';
import { FcmPushProvider } from './fcm.provider';
import type { PushDeliveryResult, PushProvider } from './push.types';

/**
 * A disabled provider keeps the in-app inbox fully functional when push
 * credentials are not configured. Delivery attempts are reported as skipped
 * instead of surfacing as errors to domain services.
 */
class DisabledPushProvider implements PushProvider {
  readonly name = 'disabled';

  isConfigured(): boolean {
    return false;
  }

  async send(messages: { token: string }[]): Promise<PushDeliveryResult[]> {
    return messages.map((message) => ({
      token: message.token,
      status: 'SKIPPED',
      errorCode: 'PUSH_NOT_CONFIGURED',
    }));
  }
}

export function createPushProvider(): PushProvider {
  const projectId = env.FIREBASE_PROJECT_ID?.trim();
  const clientEmail = env.FIREBASE_CLIENT_EMAIL?.trim();
  const privateKey = env.FIREBASE_PRIVATE_KEY?.trim();

  if (projectId && clientEmail && privateKey) {
    return new FcmPushProvider({ projectId, clientEmail, privateKey });
  }

  return new DisabledPushProvider();
}

let activeProvider: PushProvider = createPushProvider();

export function getPushProvider(): PushProvider {
  return activeProvider;
}

/** Test seam: replace the provider without importing Firebase into use cases. */
export function setPushProvider(provider: PushProvider): void {
  activeProvider = provider;
}

export function resetPushProvider(): void {
  activeProvider = createPushProvider();
}
