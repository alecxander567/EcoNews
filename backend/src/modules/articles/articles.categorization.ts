/**
 * Deterministic keyword categorisation for ingested articles.
 *
 * Providers rarely supply EcoNews category slugs, so ingestion classifies the
 * normalized text into the seeded reference categories. The rules are pure,
 * bounded, and intentionally conservative: an article may belong to none, one,
 * or two categories, and the same input always produces the same output.
 */

export const ARTICLE_CATEGORY_SLUGS = [
  'climate',
  'sustainability',
  'wildlife',
  'energy',
  'policy',
  'community',
] as const;

export type ArticleCategorySlug = (typeof ARTICLE_CATEGORY_SLUGS)[number];

export interface CategorizableArticle {
  title: string;
  summary?: string | null;
  contentExcerpt?: string | null;
}

const KEYWORDS: Record<ArticleCategorySlug, string[]> = {
  climate: [
    'climate',
    'carbon',
    'emission',
    'greenhouse',
    'warming',
    'temperature',
    'heatwave',
    'drought',
    'flood',
    'wildfire',
    'fossil fuel',
    'coal',
    'oil',
    'gas',
    'methane',
    'glacier',
    'sea level',
    'ipcc',
    'atmosphere',
    'deforestation',
    'desertification',
    'extreme weather',
  ],
  sustainability: [
    'sustainability',
    'sustainable',
    'recycling',
    'recycle',
    'waste',
    'plastic',
    'compost',
    'circular economy',
    'organic',
    'reuse',
    'zero waste',
    'upcycle',
    'fashion',
    'consumer',
    'food',
    'agriculture',
    'farming',
    'green living',
    'carbon footprint',
  ],
  wildlife: [
    'wildlife',
    'species',
    'biodiversity',
    'habitat',
    'animal',
    'bird',
    'fish',
    'whale',
    'elephant',
    'tiger',
    'bear',
    'wolf',
    'shark',
    'coral',
    'reef',
    'forest',
    'jungle',
    'savanna',
    'wetland',
    'pollinator',
    'bee',
    'butterfly',
    'insect',
    'extinction',
    'extinct',
    'conservation',
    'ecosystem',
    'marine',
    'ocean',
  ],
  energy: [
    'energy',
    'solar',
    'wind power',
    'wind farm',
    'renewable',
    'battery',
    'hydrogen',
    'nuclear',
    'electricity',
    'electric',
    'grid',
    'geothermal',
    'hydropower',
    'hydroelectric',
    'biofuel',
    'turbine',
    'power plant',
  ],
  policy: [
    'policy',
    'policies',
    'regulation',
    'legislation',
    'law',
    'court',
    'government',
    'minister',
    'parliament',
    'congress',
    'senate',
    'treaty',
    'agreement',
    'ban',
    'rule',
    'bill',
    'subsidy',
    'tax',
    'epa',
    'cop28',
    'cop29',
    'cop30',
    'summit',
    'protocol',
  ],
  community: [
    'community',
    'communities',
    'local',
    'resident',
    'neighborhood',
    'neighbourhood',
    'city',
    'town',
    'village',
    'school',
    'student',
    'volunteer',
    'campaign',
    'activist',
    'indigenous',
    'farmer',
    'cooperative',
    'initiative',
    'grassroots',
    'union',
  ],
};

const FIELD_WEIGHTS = { title: 3, summary: 2, contentExcerpt: 1 } as const;
const MAX_HITS_PER_KEYWORD = 3;
const MAX_CATEGORIES = 2;

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function keywordPattern(keyword: string): RegExp {
  const escaped = escapeRegExp(keyword);

  if (keyword.includes(' ')) {
    return new RegExp(escaped, 'gi');
  }

  // Match the word and its regular plural/gerund forms without matching
  // unrelated words that merely contain the same letters.
  return new RegExp(`\\b${escaped}(?:s|es|ing|ed)?\\b`, 'gi');
}

function countHits(text: string, keyword: string): number {
  const matches = text.match(keywordPattern(keyword));
  return matches ? Math.min(matches.length, MAX_HITS_PER_KEYWORD) : 0;
}

function scoreField(
  text: string | null | undefined,
  weight: number,
): Map<ArticleCategorySlug, number> {
  const scores = new Map<ArticleCategorySlug, number>();

  if (!text) {
    return scores;
  }

  const normalized = text.toLowerCase();

  for (const slug of ARTICLE_CATEGORY_SLUGS) {
    let score = 0;

    for (const keyword of KEYWORDS[slug]) {
      score += countHits(normalized, keyword) * weight;
    }

    if (score > 0) {
      scores.set(slug, score);
    }
  }

  return scores;
}

/**
 * Returns at most two category slugs ordered by confidence. Ties keep the
 * reference-category order so results are stable across runs.
 */
export function categorizeArticle(article: CategorizableArticle): ArticleCategorySlug[] {
  const totals = new Map<ArticleCategorySlug, number>();
  const fields = [
    { text: article.title, weight: FIELD_WEIGHTS.title },
    { text: article.summary, weight: FIELD_WEIGHTS.summary },
    { text: article.contentExcerpt, weight: FIELD_WEIGHTS.contentExcerpt },
  ];

  for (const field of fields) {
    for (const [slug, score] of scoreField(field.text, field.weight)) {
      totals.set(slug, (totals.get(slug) ?? 0) + score);
    }
  }

  return ARTICLE_CATEGORY_SLUGS.filter((slug) => (totals.get(slug) ?? 0) > 0)
    .sort((left, right) => {
      const difference = (totals.get(right) ?? 0) - (totals.get(left) ?? 0);
      return difference !== 0
        ? difference
        : ARTICLE_CATEGORY_SLUGS.indexOf(left) - ARTICLE_CATEGORY_SLUGS.indexOf(right);
    })
    .slice(0, MAX_CATEGORIES);
}
