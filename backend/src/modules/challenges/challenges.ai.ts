import { z } from 'zod';

import { getAiTextGenerator } from '../../infrastructure/ai';
import type { DailyWeatherSnapshot } from '../../infrastructure/weather/weather.types';
import type { ChallengePlan } from './challenges.types';
import { summarizeWeather } from './challenges.weather';

const CATEGORY_SLUGS = [
  'waste-reduction',
  'climate-action',
  'biodiversity',
  'sustainable-living',
] as const;

const aiChallengeSchema = z.object({
  challenges: z
    .array(
      z.object({
        title: z.string().trim().min(5).max(90),
        description: z.string().trim().min(10).max(280),
        difficulty: z.enum(['EASY', 'MEDIUM', 'HARD']),
        pointsReward: z.number().int().min(5).max(50),
        categorySlug: z.enum(CATEGORY_SLUGS),
      }),
    )
    .length(5),
});

function stripCodeFence(value: string): string {
  const trimmed = value.trim();
  const match = trimmed.match(/^```(?:json)?\s*([\s\S]*?)\s*```$/i);
  return match ? match[1] : trimmed;
}

/**
 * Parses and validates the model response. Returns null on any malformed or
 * unsafe shape so the caller can fall back to deterministic generation.
 */
export function parseAiChallenges(text: string): ChallengePlan[] | null {
  let payload: unknown;

  try {
    payload = JSON.parse(stripCodeFence(text));
  } catch {
    return null;
  }

  const parsed = aiChallengeSchema.safeParse(payload);

  if (!parsed.success) {
    return null;
  }

  const titles = new Set(parsed.data.challenges.map((challenge) => challenge.title.toLowerCase()));

  if (titles.size !== parsed.data.challenges.length) {
    return null;
  }

  return parsed.data.challenges;
}

export function buildChallengePrompt(input: {
  date: string;
  weather: DailyWeatherSnapshot | null;
}): string {
  const weatherLine = input.weather
    ? summarizeWeather(input.weather)
    : 'Weather is unavailable; use the date and season.';

  return [
    'You write short daily environmental challenges for the EcoNews app.',
    `Date: ${input.date}.`,
    `Weather context: ${weatherLine}.`,
    'Create exactly 5 challenges that are safe, specific, and doable in 10-60 minutes.',
    'Each challenge must use one of these category slugs:',
    CATEGORY_SLUGS.join(', '),
    'Use points 10-25. Use HARD only for challenges that take real effort.',
    'Titles must be unique and at most 90 characters. Descriptions at most 280 characters.',
    'Return JSON only, matching this shape:',
    '{"challenges":[{"title":"...","description":"...","difficulty":"EASY|MEDIUM|HARD","pointsReward":10,"categorySlug":"climate-action"}]}',
    'Do not include markdown fences, commentary, or extra keys.',
  ].join('\n');
}

/** Generates AI challenge plans, returning null when the provider or output is unusable. */
export async function generateAiChallenges(input: {
  date: string;
  weather: DailyWeatherSnapshot | null;
}): Promise<ChallengePlan[] | null> {
  const generator = getAiTextGenerator();

  if (!generator.isConfigured()) {
    return null;
  }

  const text = await generator.generateText({
    prompt: buildChallengePrompt(input),
    temperature: 0.9,
    maxOutputTokens: 1_500,
  });

  return text ? parseAiChallenges(text) : null;
}
