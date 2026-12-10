import { describe, expect, it } from 'vitest';

import type { DailyWeatherSnapshot } from '../src/infrastructure/weather/weather.types';
import { buildWeatherChallenges } from '../src/modules/challenges/challenges.weather';

function weather(overrides: Partial<DailyWeatherSnapshot> = {}): DailyWeatherSnapshot {
  return {
    date: '2026-12-06',
    temperatureMaxC: 22,
    temperatureMinC: 14,
    precipitationProbabilityMax: 10,
    weatherCode: 1,
    windSpeedMaxKmh: 12,
    uvIndexMax: 4,
    ...overrides,
  };
}

describe('weather challenge generation', () => {
  it('always returns five unique challenges with forecast context first', () => {
    const plans = buildWeatherChallenges(weather(), '2026-12-06');

    expect(plans).toHaveLength(5);
    expect(new Set(plans.map((plan) => plan.title)).size).toBe(5);
    expect(plans[0].title).toBe('Plan around today’s weather');
    expect(plans[0].description).toContain('22°C high');
  });

  it('is deterministic for the same date and weather', () => {
    expect(buildWeatherChallenges(weather(), '2026-12-06')).toEqual(
      buildWeatherChallenges(weather(), '2026-12-06'),
    );
  });

  it('changes the selection for a different day', () => {
    const first = buildWeatherChallenges(weather(), '2026-12-06');
    const second = buildWeatherChallenges(weather(), '2026-12-07');

    expect(first.map((plan) => plan.title)).not.toEqual(second.map((plan) => plan.title));
  });

  it('uses weather conditions when they are extreme', () => {
    const rainy = buildWeatherChallenges(
      weather({ precipitationProbabilityMax: 90, weatherCode: 61 }),
      '2026-12-06',
    );
    const hot = buildWeatherChallenges(weather({ temperatureMaxC: 34 }), '2026-12-06');

    expect(rainy.map((plan) => plan.title)).not.toEqual(hot.map((plan) => plan.title));
  });

  it('uses only known challenge category slugs', () => {
    const allowed = new Set([
      'waste-reduction',
      'climate-action',
      'biodiversity',
      'sustainable-living',
    ]);

    for (const plan of buildWeatherChallenges(weather({ weatherCode: 95 }), '2026-12-06')) {
      expect(allowed.has(plan.categorySlug)).toBe(true);
    }
  });

  it('keeps every fallback challenge doable by a normal person', () => {
    const plans = buildWeatherChallenges(
      weather({ weatherCode: 95, temperatureMaxC: 34, precipitationProbabilityMax: 90 }),
      '2026-12-06',
    );

    for (const plan of plans) {
      expect(['EASY', 'MEDIUM']).toContain(plan.difficulty);
      expect(plan.pointsReward).toBeLessThanOrEqual(25);
    }
  });
});
