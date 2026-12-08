/** A single transactional email. HTML and text are both supplied by the caller. */
export interface EmailMessage {
  to: string;
  subject: string;
  html: string;
  text: string;
}

export type EmailDeliveryStatus = 'SENT' | 'SKIPPED' | 'FAILED';

export interface EmailDeliveryResult {
  status: EmailDeliveryStatus;
  providerMessageId?: string;
  errorCode?: string;
}

/**
 * Replaceable email provider boundary. Concrete adapters live in infrastructure
 * so auth and other use cases never depend on Brevo or any other vendor.
 */
export interface EmailProvider {
  readonly name: string;
  isConfigured(): boolean;
  send(message: EmailMessage): Promise<EmailDeliveryResult>;
}
