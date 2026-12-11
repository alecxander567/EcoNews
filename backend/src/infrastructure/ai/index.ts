import { env } from '../../config/env';
import { GoogleAiTextGenerator } from './google-ai.provider';
import type { AiTextGenerator } from './ai.types';

export type { AiGroundedResult, AiSourceLink, AiTextGenerator, AiTextRequest } from './ai.types';

function createAiTextGenerator(): AiTextGenerator {
  return new GoogleAiTextGenerator({
    apiKey: env.GOOGLE_AI_API_KEY?.trim() || null,
    model: env.GOOGLE_AI_MODEL,
    baseUrl: env.GOOGLE_AI_BASE_URL,
    timeoutMs: env.GOOGLE_AI_TIMEOUT_MS,
  });
}

let activeGenerator: AiTextGenerator = createAiTextGenerator();

export function getAiTextGenerator(): AiTextGenerator {
  return activeGenerator;
}

/** Test seam: replace the provider without touching challenge use cases. */
export function setAiTextGenerator(generator: AiTextGenerator): void {
  activeGenerator = generator;
}

export function resetAiTextGenerator(): void {
  activeGenerator = createAiTextGenerator();
}
