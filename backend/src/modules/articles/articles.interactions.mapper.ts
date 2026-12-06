import type {
  ArticleCommentDto,
  ArticleSubmissionDto,
  CommentRecord,
  SubmissionRecord,
} from './articles.interactions.types';

export function toArticleCommentDto(comment: CommentRecord): ArticleCommentDto {
  const profile = comment.user?.profile ?? null;

  return {
    id: comment.id,
    articleId: comment.articleId,
    parentCommentId: comment.parentCommentId,
    content: comment.deletedAt ? null : comment.content,
    author:
      comment.user && profile
        ? {
            id: comment.user.id,
            username: profile.username,
            displayName: profile.displayName,
            avatarUrl: profile.avatarUrl,
          }
        : null,
    createdAt: comment.createdAt.toISOString(),
    updatedAt: comment.updatedAt.toISOString(),
    deleted: comment.deletedAt !== null,
  };
}

export function toArticleSubmissionDto(submission: SubmissionRecord): ArticleSubmissionDto {
  return {
    id: submission.id,
    sourceUrl: submission.sourceUrl,
    proposedTitle: submission.proposedTitle,
    proposedSummary: submission.proposedSummary,
    proposedImageUrl: submission.proposedImageUrl,
    proposedCategorySlug: submission.proposedCategorySlug,
    status: submission.status,
    articleId: submission.articleId,
    reviewReason: submission.reviewReason,
    createdAt: submission.createdAt.toISOString(),
    reviewedAt: submission.reviewedAt?.toISOString() ?? null,
  };
}
