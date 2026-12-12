import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { resetAiTextGenerator, setAiTextGenerator } from '../src/infrastructure/ai';
import {
  buildArticleActionPrompt,
  buildFallbackArticleAction,
  parseArticleAction,
} from '../src/modules/articles/articles.actions.ai';
import { prisma, resetDatabase } from './helpers/database';
import { API, app } from './helpers/http';

const baseUrl = `${API}/articles`;

async function createArticle(input: {
  title: string;
  categorySlug?: string;
  status?: 'PUBLISHED' | 'ARCHIVED';
  summary?: string;
}) {
  if (input.categorySlug) {
    await prisma.articleCategory.create({
      data: {
        name: input.categorySlug === 'community' ? 'Community' : 'Policy',
        slug: input.categorySlug,
      },
    });
  }

  return prisma.article.create({
    data: {
      origin: 'API',
      title: input.title,
      summary: input.summary ?? 'A summary of the story.',
      contentExcerpt: 'An excerpt of the story.',
      canonicalUrl: `https://example.com/${input.title.toLowerCase().replace(/\s+/g, '-')}`,
      status: input.status ?? 'PUBLISHED',
      categoryAssignments: input.categorySlug
        ? { create: [{ category: { connect: { slug: input.categorySlug } } }] }
        : undefined,
    },
  });
}

function groundedGenerator(text: string, sources = [] as Array<{ title: string; url: string }>) {
  return {
    name: 'test-ai',
    isConfigured: () => true,
    generateText: async () => null,
    generateGroundedText: async () => ({ status: 'success' as const, text, sources }),
  };
}

beforeEach(async () => {
  await resetDatabase();
});

afterEach(() => {
  resetAiTextGenerator();
});

describe('article action generation', () => {
  it('builds a prompt that summarizes the article without advice', () => {
    const prompt = buildArticleActionPrompt({
      title: 'Barangay clean-up drive',
      summary: 'Residents collected plastic waste.',
      excerpt: 'Neighbors gathered along the river.',
      categories: [{ name: 'Community', slug: 'community' }],
    });

    expect(prompt).toContain('Barangay clean-up drive');
    expect(prompt).toContain('Community');
    expect(prompt).toContain('About this article');
    expect(prompt).toContain('neutral summary of the article');
    expect(prompt).toContain('Do not search the web');
    expect(prompt).toContain('Do not give advice');
    expect(prompt).toContain('Do not mention EcoNews');
    expect(prompt).not.toContain('Google Search');
    expect(prompt).not.toContain('Follow EcoNews');
  });

  it('normalizes plain-text responses and rejects unusable text', () => {
    expect(parseArticleAction('Plant native trees with your neighbors.')).toBe(
      'Plant native trees with your neighbors.',
    );
    expect(parseArticleAction('Plant   native\ntrees with your neighbors.')).toBe(
      'Plant native trees with your neighbors.',
    );
    expect(parseArticleAction('Too short.')).toBeNull();
    expect(parseArticleAction('x'.repeat(1_201))).toBeNull();
  });

  it('drops a trailing partial sentence when the model is cut off', () => {
    expect(parseArticleAction('Plant native trees with your neighbors. Bring gloves and')).toBe(
      'Plant native trees with your neighbors.',
    );

    // A response that never produced a complete sentence is unusable.
    expect(parseArticleAction('Plant native trees with your neighbors and bring')).toBeNull();
  });

  it('falls back to the article summary without advice', () => {
    const summaryFallback = buildFallbackArticleAction({
      title: 'Barangay river clean-up',
      summary: 'Residents removed two tons of plastic from the river.',
      excerpt: null,
      categories: [{ name: 'Community', slug: 'community' }],
    });

    expect(summaryFallback).toBe('Residents removed two tons of plastic from the river.');

    const excerptFallback = buildFallbackArticleAction({
      title: 'New film tops the box office',
      summary: null,
      excerpt: 'A local film broke opening-weekend records.',
      categories: [{ name: 'Entertainment', slug: 'entertainment' }],
    });

    expect(excerptFallback).toBe('A local film broke opening-weekend records.');
    expect(excerptFallback).not.toContain('As a citizen');
    expect(excerptFallback).not.toContain('EcoNews');

    expect(
      buildFallbackArticleAction({
        title: 'Community clean-up',
        summary: null,
        excerpt: null,
        categories: [{ name: 'Community', slug: 'community' }],
      }),
    ).toBe('A short summary is not available for this story right now.');
  });

  it('never builds a fallback from a summary that stops mid-sentence', () => {
    const environmental = buildFallbackArticleAction({
      title: 'Barangay river clean-up',
      summary:
        'Residents removed two tons of plastic from the river and then they continued to clean the',
      excerpt: null,
      categories: [{ name: 'Community', slug: 'community' }],
    });

    expect(environmental).not.toContain('two tons');
    expect(environmental).toBe('A short summary is not available for this story right now.');

    const other = buildFallbackArticleAction({
      title: 'New film tops the box office',
      summary: 'A local film broke opening-weekend records and then the studio',
      excerpt: null,
      categories: [{ name: 'Entertainment', slug: 'entertainment' }],
    });

    expect(other).toBe('A short summary is not available for this story right now.');
  });
});

describe('GET /api/v1/articles/:id/action', () => {
  it('returns the deterministic fallback when AI is not configured', async () => {
    const article = await createArticle({
      title: 'Community river clean-up',
      categorySlug: 'community',
    });

    const response = await request(app).get(`${baseUrl}/${article.id}/action`);

    expect(response.status).toBe(200);
    expect(response.body.data.text).toBe('A summary of the story.');
    expect(response.body.data.sources).toEqual([]);
  });

  it('generates once, stores the sources, and returns the same note later', async () => {
    let calls = 0;
    setAiTextGenerator({
      ...groundedGenerator(
        'The barangay and DENR are restoring the river. Join the next clean-up.',
        [{ title: 'DENR river program', url: 'https://denr.gov.ph/river-program' }],
      ),
      generateGroundedText: async () => {
        calls += 1;
        return {
          status: 'success' as const,
          text: 'The barangay and DENR are restoring the river. Join the next clean-up.',
          sources: [{ title: 'DENR river program', url: 'https://denr.gov.ph/river-program' }],
        };
      },
    });
    const article = await createArticle({ title: 'Community river clean-up' });

    const first = await request(app).get(`${baseUrl}/${article.id}/action`);
    const second = await request(app).get(`${baseUrl}/${article.id}/action`);

    expect(first.status).toBe(200);
    expect(first.body.data.text).toContain('DENR');
    expect(first.body.data.sources).toEqual([
      { title: 'DENR river program', url: 'https://denr.gov.ph/river-program' },
    ]);
    expect(second.body.data).toEqual(first.body.data);
    expect(calls).toBe(1);
  });

  it('returns a friendly error when the AI runs out of output tokens', async () => {
    setAiTextGenerator({
      name: 'test-ai',
      isConfigured: () => true,
      generateText: async () => null,
      generateGroundedText: async () => ({ status: 'failure' as const, reason: 'max_tokens' }),
    });
    const article = await createArticle({ title: 'Community river clean-up' });

    const response = await request(app).get(`${baseUrl}/${article.id}/action`);

    expect(response.status).toBe(503);
    expect(response.body.error.code).toBe('AI_OUT_OF_TOKENS');
    expect(response.body.error.message).toContain('Something went wrong');

    const stored = await prisma.article.findUnique({
      where: { id: article.id },
      select: { actionNote: true },
    });
    expect(stored?.actionNote).toBeNull();
  });

  it('returns 404 for missing or non-published articles', async () => {
    const archived = await createArticle({ title: 'Archived story', status: 'ARCHIVED' });

    const missing = await request(app).get(
      `${baseUrl}/00000000-0000-0000-0000-000000000000/action`,
    );
    const hidden = await request(app).get(`${baseUrl}/${archived.id}/action`);

    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('ARTICLE_NOT_FOUND');
    expect(hidden.status).toBe(404);
    expect(hidden.body.error.code).toBe('ARTICLE_NOT_FOUND');
  });
});
