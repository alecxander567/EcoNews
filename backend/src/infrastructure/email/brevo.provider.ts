import type { EmailDeliveryResult, EmailMessage, EmailProvider } from './email.types';

const BREVO_SEND_ENDPOINT = 'https://api.brevo.com/v3/smtp/email';

interface BrevoConfig {
  apiKey: string;
  senderEmail: string;
  senderName: string;
  timeoutMs: number;
}

interface BrevoResponse {
  messageId?: string;
  code?: string;
  message?: string;
}

/**
 * Brevo transactional email adapter. It uses the HTTP API directly so the
 * backend does not need an SDK. Failures are returned, never thrown, so a
 * password reset request never fails because email delivery did.
 */
export class BrevoEmailProvider implements EmailProvider {
  readonly name = 'brevo';

  constructor(private readonly config: BrevoConfig) {}

  isConfigured(): boolean {
    return Boolean(this.config.apiKey && this.config.senderEmail);
  }

  async send(message: EmailMessage): Promise<EmailDeliveryResult> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.config.timeoutMs);

    try {
      const response = await fetch(BREVO_SEND_ENDPOINT, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'api-key': this.config.apiKey,
        },
        body: JSON.stringify({
          sender: {
            email: this.config.senderEmail,
            name: this.config.senderName,
          },
          to: [{ email: message.to }],
          subject: message.subject,
          htmlContent: message.html,
          textContent: message.text,
        }),
        signal: controller.signal,
      });

      if (!response.ok) {
        return {
          status: 'FAILED',
          errorCode: `BREVO_HTTP_${response.status}`,
        };
      }

      const payload = (await response.json().catch(() => null)) as BrevoResponse | null;

      return {
        status: 'SENT',
        providerMessageId: payload?.messageId,
      };
    } catch (error) {
      return {
        status: 'FAILED',
        errorCode:
          (error as { name?: string } | null)?.name === 'AbortError' ? 'TIMEOUT' : 'NETWORK_ERROR',
      };
    } finally {
      clearTimeout(timeout);
    }
  }
}
