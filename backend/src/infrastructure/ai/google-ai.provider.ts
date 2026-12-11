import { z } from 'zod';

import { logger } from '../logging/logger';
import type { AiGroundedResult, AiSourceLink, AiTextGenerator, AiTextRequest } from './ai.types';

interface GoogleAiOptions {
  apiKey: string | null;
  model: string;
  baseUrl: string;
  timeoutMs: number;
}

const responseSchema = z.object({
  candidates: z
    .array(
      z.object({
        content: z
          .object({
            parts: z.array(z.object({ text: z.string().optional() })).optional(),
          })
          .optional(),
        finishReason: z.string().optional(),
        groundingMetadata: z
          .object({
            groundingChunks: z
              .array(
                z.object({
                  web: z
                    .object({
                      uri: z.string().optional(),
                      title: z.string().optional(),
                    })
                    .optional(),
                }),
              )
              .optional(),
          })
          .optional(),
      }),
    )
    .optional(),
  error: z
    .object({
      code: z.number().optional(),
      message: z.string().optional(),
    })
    .optional(),
});

type ParsedCandidate = NonNullable<
  NonNullable<z.infer<typeof responseSchema>['candidates']>[number]
>;

interface GenerateContentBody {
  contents: Array<{ role: 'user'; parts: Array<{ text: string }> }>;
  tools?: Array<{ google_search: Record<string, never> }>;
  generationConfig: {
    temperature: number;
    maxOutputTokens?: number;
    responseMimeType?: 'application/json';
  };
}

function candidateText(candidate: ParsedCandidate | undefined): string {
  return (candidate?.content?.parts ?? [])
    .map((part) => part.text ?? '')
    .join('')
    .trim();
}

function safeHostname(url: string): string | null {
  try {
    const parsed = new URL(url);

    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }

    return parsed.hostname.replace(/^www\./, '');
  } catch {
    return null;
  }
}

function candidateSources(candidate: ParsedCandidate | undefined): AiSourceLink[] {
  const seen = new Set<string>();

  return (candidate?.groundingMetadata?.groundingChunks ?? [])
    .flatMap((chunk) => {
      const url = chunk.web?.uri?.trim();
      const title = chunk.web?.title?.trim();
      const hostname = url ? safeHostname(url) : null;

      if (!url || !hostname || seen.has(url)) {
        return [];
      }

      seen.add(url);
      return [{ title: title || hostname, url }];
    })
    .slice(0, 5);
}

/** Google AI (Gemini) text adapter. The API key is sent as a header, never a URL. */
export class GoogleAiTextGenerator implements AiTextGenerator {
  readonly name = 'google-ai';

  constructor(private readonly options: GoogleAiOptions) {}

  isConfigured(): boolean {
    return Boolean(this.options.apiKey && this.options.model);
  }

  async generateText(request: AiTextRequest): Promise<string | null> {
    const candidate = await this.generate(request, { json: true });

    if (!candidate) {
      return null;
    }

    const text = candidateText(candidate);
    return text.length > 0 ? text : null;
  }

  async generateGroundedText(request: AiTextRequest): Promise<AiGroundedResult> {
    if (!this.isConfigured()) {
      return { status: 'failure', reason: 'not_configured' };
    }

    const candidate = await this.generate(request, { json: false, grounded: true });

    if (!candidate) {
      return { status: 'failure', reason: 'provider_error' };
    }

    if (candidate.finishReason === 'MAX_TOKENS') {
      return { status: 'failure', reason: 'max_tokens' };
    }

    const text = candidateText(candidate);

    if (!text) {
      return { status: 'failure', reason: 'provider_error' };
    }

    return {
      status: 'success',
      text,
      sources: candidateSources(candidate),
    };
  }

  private async generate(
    request: AiTextRequest,
    options: { json: boolean; grounded?: boolean },
  ): Promise<ParsedCandidate | null> {
    if (!this.options.apiKey) {
      return null;
    }

    const url = `${this.options.baseUrl.replace(/\/$/, '')}/models/${encodeURIComponent(
      this.options.model,
    )}:generateContent`;

    const body: GenerateContentBody = {
      contents: [{ role: 'user', parts: [{ text: request.prompt }] }],
      generationConfig: {
        temperature: request.temperature ?? 0.8,
        ...(request.maxOutputTokens ? { maxOutputTokens: request.maxOutputTokens } : {}),
        // Grounding with Google Search is incompatible with JSON output.
        ...(options.json ? { responseMimeType: 'application/json' as const } : {}),
      },
      ...(options.grounded ? { tools: [{ google_search: {} }] } : {}),
    };

    let response: Response;

    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-goog-api-key': this.options.apiKey,
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch {
      return null;
    }

    if (!response.ok) {
      logger.warn('AI provider request failed', {
        provider: this.name,
        status: response.status,
        grounded: Boolean(options.grounded),
      });
      return null;
    }

    const parsed = responseSchema.safeParse(await response.json().catch(() => null));

    if (!parsed.success) {
      return null;
    }

    return parsed.data.candidates?.[0] ?? null;
  }
}
