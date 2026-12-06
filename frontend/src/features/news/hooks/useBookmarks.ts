import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import type { Paginated } from "../types/article";
import type { Article, ArticleDetail } from "../types/article";
import {
  interactionsService,
  type PaginationQuery,
} from "../services/interactions.service";
import type { BookmarkState } from "../types/interactions";

const bookmarksKey = (query: PaginationQuery) => ["bookmarks", query] as const;

function withBookmarkState<T extends Article>(
  article: T,
  bookmarked: boolean,
): T {
  if (!article.viewer) {
    return article;
  }

  const viewer = { ...article.viewer, bookmarked };

  if ("stats" in article) {
    const detail = article as T & ArticleDetail;
    return {
      ...detail,
      viewer,
      stats: {
        ...detail.stats,
        bookmarkCount: Math.max(
          0,
          detail.stats.bookmarkCount + (bookmarked ? 1 : -1),
        ),
      },
    } as T;
  }

  return { ...article, viewer };
}

function patchArticleCaches(
  queryClient: ReturnType<typeof useQueryClient>,
  articleId: string,
  bookmarked: boolean,
) {
  queryClient.setQueriesData<Paginated<Article>>(
    { queryKey: ["articles"] },
    (data) =>
      data
        ? {
            ...data,
            items: data.items.map((article) =>
              article.id === articleId
                ? withBookmarkState(article, bookmarked)
                : article,
            ),
          }
        : data,
  );

  queryClient.setQueryData<ArticleDetail>(["article", articleId], (article) =>
    article ? withBookmarkState(article, bookmarked) : article,
  );

  queryClient.setQueriesData<Paginated<Article>>(
    { queryKey: ["bookmarks"] },
    (data) =>
      data
        ? {
            ...data,
            items: bookmarked
              ? data.items.map((article) =>
                  article.id === articleId
                    ? withBookmarkState(article, true)
                    : article,
                )
              : data.items.filter((article) => article.id !== articleId),
          }
        : data,
  );
}

/** Server-backed bookmarks list; replaces the previous local-only store. */
export function useBookmarks(query: PaginationQuery = {}) {
  return useQuery({
    queryKey: bookmarksKey(query),
    queryFn: ({ signal }) => interactionsService.listBookmarks(query, signal),
  });
}

export function useToggleBookmark() {
  const queryClient = useQueryClient();

  return useMutation<
    BookmarkState,
    Error,
    { articleId: string; bookmarked: boolean },
    { articles: Array<[readonly unknown[], unknown]>; detail: unknown }
  >({
    mutationFn: ({ articleId, bookmarked }) =>
      bookmarked
        ? interactionsService.addBookmark(articleId)
        : interactionsService.removeBookmark(articleId),
    onMutate: async ({ articleId, bookmarked }) => {
      await queryClient.cancelQueries({ queryKey: ["articles"] });
      await queryClient.cancelQueries({ queryKey: ["bookmarks"] });

      const snapshot = {
        articles: queryClient.getQueriesData({ queryKey: ["articles"] }),
        detail: queryClient.getQueryData(["article", articleId]),
      };

      patchArticleCaches(queryClient, articleId, bookmarked);
      return snapshot;
    },
    onError: (_error, variables, context) => {
      context?.articles.forEach(([key, data]) =>
        queryClient.setQueryData(key, data),
      );
      queryClient.setQueryData(
        ["article", variables.articleId],
        context?.detail,
      );
    },
    onSettled: (_data, _error, variables) => {
      void queryClient.invalidateQueries({ queryKey: ["bookmarks"] });
      void queryClient.invalidateQueries({
        queryKey: ["article", variables.articleId],
      });
      void queryClient.invalidateQueries({
        queryKey: ["profile", "analytics"],
      });
    },
  });
}
