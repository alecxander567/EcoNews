export interface AiTextRequest {
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
}

export interface AiSourceLink {
  title: string;
  url: string;
}

export type AiGroundedResult =
  | {
      status: 'success';
      text: string;
      sources: AiSourceLink[];
    }
  | {
      status: 'failure';
      reason: 'not_configured' | 'max_tokens' | 'provider_error';
    };

/**
 * Replaceable text-generation boundary. Domain modules own their prompts and
 * response validation; infrastructure only talks to the provider.
 */
export interface AiTextGenerator {
  readonly name: string;
  isConfigured(): boolean;
  generateText(request: AiTextRequest): Promise<string | null>;
  /** Plain-text generation grounded with Google Search, including source links. */
  generateGroundedText(request: AiTextRequest): Promise<AiGroundedResult>;
}
