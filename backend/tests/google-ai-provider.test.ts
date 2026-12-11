import { afterEach, describe, expect, it, vi } from 'vitest';

import { GoogleAiTextGenerator } from '../src/infrastructure/ai/google-ai.provider';

function createGenerator() {
  return new GoogleAiTextGenerator({
    apiKey: 'test-key',
    model: 'gemini-3.5-flash-lite',
    baseUrl: 'https://example.test/v1beta',
    timeoutMs: 1_000,
  });
}

function jsonResponse(payload: unknown): Response {
  return new Response(JSON.stringify(payload), {
    status: 200,
    headers: { 'Content-Type': 'application/json' },
  });
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('GoogleAiTextGenerator', () => {
  it('uses plain-text search grounding and returns deduplicated sources', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      jsonResponse({
        candidates: [
          {
            content: { parts: [{ text: 'The DENR is restoring the river.' }] },
            finishReason: 'STOP',
            groundingMetadata: {
              groundingChunks: [
                { web: { uri: 'https://denr.gov.ph/river', title: 'DENR river program' } },
                { web: { uri: 'https://denr.gov.ph/river', title: 'Duplicate' } },
                { web: { uri: 'https://example.org/story', title: '' } },
              ],
            },
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    const result = await createGenerator().generateGroundedText({
      prompt: 'Research this article.',
      maxOutputTokens: 1_200,
    });

    expect(result).toEqual({
      status: 'success',
      text: 'The DENR is restoring the river.',
      sources: [
        { title: 'DENR river program', url: 'https://denr.gov.ph/river' },
        { title: 'example.org', url: 'https://example.org/story' },
      ],
    });

    const body = JSON.parse((fetchMock.mock.calls[0]?.[1] as RequestInit).body as string) as {
      tools?: unknown;
      generationConfig?: { responseMimeType?: string; maxOutputTokens?: number };
    };

    expect(body.tools).toEqual([{ google_search: {} }]);
    expect(body.generationConfig?.responseMimeType).toBeUndefined();
    expect(body.generationConfig?.maxOutputTokens).toBe(1_200);
  });

  it('reports MAX_TOKENS without returning partial text', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        jsonResponse({
          candidates: [
            {
              content: { parts: [{ text: 'This response was cut off' }] },
              finishReason: 'MAX_TOKENS',
            },
          ],
        }),
      ),
    );

    await expect(
      createGenerator().generateGroundedText({ prompt: 'Research this article.' }),
    ).resolves.toEqual({ status: 'failure', reason: 'max_tokens' });
  });

  it('keeps JSON mode for the existing challenge generator', async () => {
    const fetchMock = vi.fn(async (_input: RequestInfo | URL, _init?: RequestInit) =>
      jsonResponse({
        candidates: [
          {
            content: { parts: [{ text: '{"challenges":[]}' }] },
            finishReason: 'STOP',
          },
        ],
      }),
    );
    vi.stubGlobal('fetch', fetchMock);

    await expect(createGenerator().generateText({ prompt: 'Make challenges.' })).resolves.toBe(
      '{"challenges":[]}',
    );

    const body = JSON.parse((fetchMock.mock.calls[0]?.[1] as RequestInit).body as string) as {
      generationConfig?: { responseMimeType?: string };
    };

    expect(body.generationConfig?.responseMimeType).toBe('application/json');
  });
});
