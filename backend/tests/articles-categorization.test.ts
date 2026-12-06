import { describe, expect, it } from 'vitest';

import { categorizeArticle } from '../src/modules/articles/articles.categorization';

describe('article categorization', () => {
  it('classifies wildlife and habitat text', () => {
    expect(
      categorizeArticle({
        title: 'Pollinator corridors bring biodiversity back to farmland',
        summary: 'Wildflower strips connect habitat for bees and butterflies.',
      }),
    ).toContain('wildlife');
  });

  it('classifies energy and policy text with title weighting', () => {
    const [first, second] = categorizeArticle({
      title: 'Community solar project wins approval',
      summary: 'The city council approved a shared renewable energy array.',
    });

    expect(first).toBe('energy');
    expect(second).toBe('community');
  });

  it('classifies climate coverage', () => {
    expect(
      categorizeArticle({
        title: 'Heatwave pushes glaciers to record melt',
        contentExcerpt:
          'Methane emissions and warming temperatures are accelerating sea level rise.',
      }),
    ).toContain('climate');
  });

  it('returns no category when nothing relevant matches', () => {
    expect(
      categorizeArticle({
        title: 'Raptors forward returns to practice',
        summary: 'The team expects him back before the playoffs.',
      }),
    ).toEqual([]);
  });

  it('matches whole words only', () => {
    expect(categorizeArticle({ title: 'A gasp of relief' })).toEqual([]);
  });

  it('returns at most two stable categories', () => {
    const first = categorizeArticle({
      title: 'Wildlife habitat restored',
      summary: 'A community energy project cut carbon emissions under a new policy.',
    });
    const second = categorizeArticle({
      title: 'Wildlife habitat restored',
      summary: 'A community energy project cut carbon emissions under a new policy.',
    });

    expect(first).toHaveLength(2);
    expect(first).toEqual(second);
  });
});
