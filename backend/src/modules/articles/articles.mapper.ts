import type {
  ArticleCategoryDto,
  ArticleCategoryRecord,
  ArticleDetailDto,
  ArticleDetailRecord,
  ArticleListItemDto,
  ArticleListRecord,
  ArticleTagDto,
} from './articles.types';

const WORDS_PER_MINUTE = 200;

function readMinutesFor(text: string | null): number {
  if (!text) {
    return 1;
  }

  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / WORDS_PER_MINUTE));
}

export function toArticleCategoryDto(record: ArticleCategoryRecord): ArticleCategoryDto {
  return {
    id: record.id,
    name: record.name,
    slug: record.slug,
    description: record.description,
  };
}

function sortedCategories(article: ArticleListRecord): ArticleCategoryDto[] {
  return article.categoryAssignments
    .map((assignment) => toArticleCategoryDto(assignment.category))
    .sort((left, right) => left.name.localeCompare(right.name));
}

/** Maps a persistence record to the public list shape; Prisma fields never leak. */
export function toArticleListItemDto(article: ArticleListRecord): ArticleListItemDto {
  return {
    id: article.id,
    title: article.title,
    summary: article.summary,
    excerpt: article.contentExcerpt,
    canonicalUrl: article.canonicalUrl,
    imageUrl: article.imageUrl,
    publisherName: article.publisherName,
    source: article.source
      ? {
          id: article.source.id,
          name: article.source.name,
          websiteUrl: article.source.websiteUrl,
        }
      : null,
    publishedAt: article.publishedAt?.toISOString() ?? null,
    readMinutes: readMinutesFor(article.contentExcerpt ?? article.summary),
    categories: sortedCategories(article),
  };
}

export function toArticleDetailDto(article: ArticleDetailRecord): ArticleDetailDto {
  const tags: ArticleTagDto[] = article.tagAssignments
    .map((assignment) => ({
      id: assignment.tag.id,
      name: assignment.tag.name,
      slug: assignment.tag.slug,
    }))
    .sort((left, right) => left.name.localeCompare(right.name));

  return {
    ...toArticleListItemDto(article),
    origin: article.origin,
    status: article.status,
    tags,
  };
}
