import { z } from 'zod';

import type { AiTextGenerator, AiTextRequest } from './ai.types';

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
      }),
    )
    .optional(),
});

/** Google AI (Gemini) text adapter. The API key is sent as a header, never a URL. */
export class GoogleAiTextGenerator implements AiTextGenerator {
  readonly name = 'google-ai';

  constructor(private readonly options: GoogleAiOptions) {}

  isConfigured(): boolean {
    return Boolean(this.options.apiKey && this.options.model);
  }

  async generateText(request: AiTextRequest): Promise<string | null> {
    if (!this.options.apiKey) {
      return null;
    }

    const url = `${this.options.baseUrl.replace(/\/$/, '')}/models/${encodeURIComponent(
      this.options.model,
    )}:generateContent`;

    let response: Response;

    try {
      response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
          'x-goog-api-key': this.options.apiKey,
        },
        body: JSON.stringify({
          contents: [{ role: 'user', parts: [{ text: request.prompt }] }],
          generationConfig: {
            temperature: request.temperature ?? 0.8,
            ...(request.maxOutputTokens ? { maxOutputTokens: request.maxOutputTokens } : {}),
            responseMimeType: 'application/json',
          },
        }),
        signal: AbortSignal.timeout(this.options.timeoutMs),
      });
    } catch {
      return null;
    }

    if (!response.ok) {
      return null;
    }

    const parsed = responseSchema.safeParse(await response.json().catch(() => null));

    if (!parsed.success) {
      return null;
    }

    const text = (parsed.data.candidates?.[0]?.content?.parts ?? [])
      .map((part) => part.text ?? '')
      .join('')
      .trim();

    return text.length > 0 ? text : null;
  }
}
