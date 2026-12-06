import { request } from "../../../lib/api/client";
import type { Article, Paginated, VoteType } from "../types/article";
import type {
  ArticleComment,
  ArticleSubmission,
  BookmarkState,
  PaginatedComments,
  PaginatedSubmissions,
  VoteSummary,
} from "../types/interactions";

export interface PaginationQuery {
  page?: number;
  limit?: number;
}

/** API calls for article interactions. No UI or cache logic lives here. */
export const interactionsService = {
  listBookmarks(
    query: PaginationQuery = {},
    signal?: AbortSignal,
  ): Promise<Paginated<Article>> {
    return request<Paginated<Article>>("/articles/bookmarks", {
      query: { ...query },
      signal,
    });
  },

  vote(articleId: string, vote: VoteType): Promise<VoteSummary> {
    return request<VoteSummary>(
      `/articles/${encodeURIComponent(articleId)}/vote`,
      {
        method: "PUT",
        body: { vote },
      },
    );
  },

  removeVote(articleId: string): Promise<VoteSummary> {
    return request<VoteSummary>(
      `/articles/${encodeURIComponent(articleId)}/vote`,
      {
        method: "DELETE",
      },
    );
  },

  addBookmark(articleId: string): Promise<BookmarkState> {
    return request<BookmarkState>(
      `/articles/${encodeURIComponent(articleId)}/bookmark`,
      {
        method: "PUT",
      },
    );
  },

  removeBookmark(articleId: string): Promise<BookmarkState> {
    return request<BookmarkState>(
      `/articles/${encodeURIComponent(articleId)}/bookmark`,
      {
        method: "DELETE",
      },
    );
  },

  listComments(
    articleId: string,
    query: PaginationQuery = {},
    signal?: AbortSignal,
  ): Promise<PaginatedComments> {
    return request<PaginatedComments>(
      `/articles/${encodeURIComponent(articleId)}/comments`,
      { query: { ...query }, signal },
    );
  },

  createComment(
    articleId: string,
    input: { content: string; parentCommentId?: string },
  ): Promise<ArticleComment> {
    return request<ArticleComment>(
      `/articles/${encodeURIComponent(articleId)}/comments`,
      { method: "POST", body: input },
    );
  },

  updateComment(
    articleId: string,
    commentId: string,
    content: string,
  ): Promise<ArticleComment> {
    return request<ArticleComment>(
      `/articles/${encodeURIComponent(articleId)}/comments/${encodeURIComponent(commentId)}`,
      { method: "PATCH", body: { content } },
    );
  },

  deleteComment(articleId: string, commentId: string): Promise<void> {
    return request<void>(
      `/articles/${encodeURIComponent(articleId)}/comments/${encodeURIComponent(commentId)}`,
      { method: "DELETE" },
    );
  },

  submitArticle(input: {
    sourceUrl: string;
    proposedTitle?: string;
    summary?: string;
    imageUrl?: string;
    categorySlug?: string;
  }): Promise<ArticleSubmission> {
    return request<ArticleSubmission>("/articles/submissions", {
      method: "POST",
      body: input,
    });
  },

  listMySubmissions(
    query: PaginationQuery = {},
    signal?: AbortSignal,
  ): Promise<PaginatedSubmissions> {
    return request<PaginatedSubmissions>("/articles/submissions/mine", {
      query: { ...query },
      signal,
    });
  },
};
