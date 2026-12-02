import {
  keepPreviousData,
  useQuery,
  type UseQueryResult,
} from "@tanstack/react-query";

import { HttpError } from "../../../lib/api/client";
import { articlesService } from "../services/articles.service";
import type { Article, ArticleQuery, Paginated } from "../types/article";

const queryKey = (query: ArticleQuery) => ["articles", query] as const;

/** Owns server state for the article feed. UI components only consume the result. */
export function useArticles(
  query: ArticleQuery = {},
): UseQueryResult<Paginated<Article>, Error> {
  return useQuery({
    queryKey: queryKey(query),
    queryFn: ({ signal }) => articlesService.list(query, signal),
    placeholderData: keepPreviousData,
  });
}

export function articleErrorMessage(error: Error | null): string {
  if (!error) {
    return "";
  }
  return error instanceof HttpError
    ? error.message
    : "Something went wrong while loading articles.";
}
