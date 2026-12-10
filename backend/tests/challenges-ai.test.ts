import { describe, expect, it } from 'vitest';

import { buildChallengePrompt, parseAiChallenges } from '../src/modules/challenges/challenges.ai';

function validPayload() {
  return {
    challenges: Array.from({ length: 5 }, (_, index) => ({
      title: `Challenge ${index + 1}`,
      description: `A specific environmental action number ${index + 1}.`,
      difficulty: 'EASY',
      pointsReward: 10,
      categorySlug: 'climate-action',
    })),
  };
}

describe('AI challenge generation', () => {
  it('parses valid JSON and markdown-fenced JSON', () => {
    const payload = validPayload();

    expect(parseAiChallenges(JSON.stringify(payload))).toHaveLength(5);
    expect(parseAiChallenges(`\`\`\`json\n${JSON.stringify(payload)}\n\`\`\``)).toHaveLength(5);
  });

  it('rejects malformed, incomplete, duplicate, and unknown-category output', () => {
    expect(parseAiChallenges('not json')).toBeNull();

    const incomplete = validPayload();
    incomplete.challenges = incomplete.challenges.slice(0, 4);
    expect(parseAiChallenges(JSON.stringify(incomplete))).toBeNull();

    const duplicate = validPayload();
    duplicate.challenges[1].title = duplicate.challenges[0].title;
    expect(parseAiChallenges(JSON.stringify(duplicate))).toBeNull();

    const unknownCategory = validPayload();
    unknownCategory.challenges[0].categorySlug = 'space-flight';
    expect(parseAiChallenges(JSON.stringify(unknownCategory))).toBeNull();
  });

  it('builds a prompt with the date, weather, categories, and JSON contract', () => {
    const prompt = buildChallengePrompt({
      date: '2026-12-06',
      weather: {
        date: '2026-12-06',
        temperatureMaxC: 31,
        temperatureMinC: 24,
        precipitationProbabilityMax: 80,
        weatherCode: 61,
        windSpeedMaxKmh: 10,
        uvIndexMax: 3,
      },
    });

    expect(prompt).toContain('2026-12-06');
    expect(prompt).toContain('31°C high');
    expect(prompt).toContain('climate-action');
    expect(prompt).toContain('"challenges"');
    expect(prompt).toContain('Philippines');
    expect(prompt).toContain('Never use HARD');
  });
});
