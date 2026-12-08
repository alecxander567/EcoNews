import { env } from '../../config/env';
import { BrevoEmailProvider } from './brevo.provider';
import type { EmailDeliveryResult, EmailMessage, EmailProvider } from './email.types';

/**
 * A disabled provider keeps password reset requests behaving identically when
 * email credentials are absent: the endpoint returns the same generic response
 * and the delivery attempt is reported as skipped.
 */
class DisabledEmailProvider implements EmailProvider {
  readonly name = 'disabled';

  isConfigured(): boolean {
    return false;
  }

  async send(_message: EmailMessage): Promise<EmailDeliveryResult> {
    return { status: 'SKIPPED', errorCode: 'EMAIL_NOT_CONFIGURED' };
  }
}

export function createEmailProvider(): EmailProvider {
  const apiKey = env.BREVO_API_KEY;
  const senderEmail = env.BREVO_SENDER_EMAIL;

  if (apiKey && senderEmail) {
    return new BrevoEmailProvider({
      apiKey,
      senderEmail,
      senderName: env.BREVO_SENDER_NAME,
      timeoutMs: env.BREVO_TIMEOUT_MS,
    });
  }

  return new DisabledEmailProvider();
}

let activeProvider: EmailProvider = createEmailProvider();

export function getEmailProvider(): EmailProvider {
  return activeProvider;
}

/** Test seam: replace the provider without importing Brevo into use cases. */
export function setEmailProvider(provider: EmailProvider): void {
  activeProvider = provider;
}

export function resetEmailProvider(): void {
  activeProvider = createEmailProvider();
}
