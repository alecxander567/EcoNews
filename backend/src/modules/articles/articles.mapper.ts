import type {
  ArticleCategoryDto,
  ArticleCategoryRecord,
  ArticleDetailDto,
  ArticleDetailRecord,
  ArticleDetailStatsDto,
  ArticleListItemDto,
  ArticleListRecord,
  ArticleTagDto,
  ArticleViewerStateDto,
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

function viewerState(
  article: ArticleListRecord,
  viewerId: string | null,
): ArticleViewerStateDto | null {
  if (!viewerId) {
    return null;
  }

  return {
    vote: article.votes[0]?.vote ?? null,
    bookmarked: article.bookmarks.length > 0,
  };
}

/** Maps a persistence record to the public list shape; Prisma fields never leak. */
export function toArticleListItemDto(
  article: ArticleListRecord,
  viewerId: string | null,
): ArticleListItemDto {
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
    viewer: viewerState(article, viewerId),
  };
}

function sortedTags(article: ArticleDetailRecord): ArticleTagDto[] {
  return article.tagAssignments
    .map((assignment) => ({
      id: assignment.tag.id,
      name: assignment.tag.name,
      slug: assignment.tag.slug,
    }))
    .sort((left, right) => left.name.localeCompare(right.name));
}

export function toArticleDetailDto(
  article: ArticleDetailRecord,
  stats: ArticleDetailStatsDto,
  viewerId: string | null,
): ArticleDetailDto {
  return {
    ...toArticleListItemDto(article, viewerId),
    origin: article.origin,
    status: article.status,
    tags: sortedTags(article),
    stats,
  };
}
