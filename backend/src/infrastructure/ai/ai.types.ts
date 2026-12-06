export interface AiTextRequest {
  prompt: string;
  temperature?: number;
  maxOutputTokens?: number;
}

/**
 * Replaceable text-generation boundary. Domain modules own their prompts and
 * response validation; infrastructure only talks to the provider.
 */
export interface AiTextGenerator {
  readonly name: string;
  isConfigured(): boolean;
  generateText(request: AiTextRequest): Promise<string | null>;
}
