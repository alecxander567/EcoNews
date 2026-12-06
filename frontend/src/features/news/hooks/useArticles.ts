import {
  keepPreviousData,
  useMutation,
  useQuery,
  type UseQueryResult,
} from "@tanstack/react-query";

import { HttpError } from "../../../lib/api/client";
import { articlesService } from "../services/articles.service";
import type {
  Article,
  ArticleQuery,
  Paginated,
  UrlPreview,
} from "../types/article";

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

/** Fetches Open Graph metadata for a URL through the SSRF-safe backend. */
export function useUrlPreview() {
  return useMutation<UrlPreview, Error, string>({
    mutationFn: (url) => articlesService.previewUrl(url),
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
