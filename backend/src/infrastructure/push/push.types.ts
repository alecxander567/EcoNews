/** A single provider delivery request. Content is limited to safe display text. */
export interface PushMessage {
  token: string;
  title: string;
  body: string;
  data: Record<string, string>;
}

export type PushDeliveryStatus = 'SENT' | 'FAILED' | 'SKIPPED';

export interface PushDeliveryResult {
  token: string;
  status: PushDeliveryStatus;
  errorCode?: string;
  /** True when the provider says the device token is no longer valid. */
  invalidToken?: boolean;
}

/**
 * Replaceable push provider boundary. Concrete adapters live in infrastructure
 * so notification use cases never depend on Firebase or any other vendor.
 */
export interface PushProvider {
  readonly name: string;
  isConfigured(): boolean;
  send(messages: PushMessage[]): Promise<PushDeliveryResult[]>;
}
