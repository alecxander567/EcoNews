import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { HttpError } from "../../../lib/api/client";
import { articlesService } from "../services/articles.service";
import type { ArticleDetail } from "../types/article";

/** Owns server state for a single article. */
export function useArticle(id: string): UseQueryResult<ArticleDetail, Error> {
  return useQuery({
    queryKey: ["article", id] as const,
    queryFn: ({ signal }) => articlesService.getById(id, signal),
    enabled: Boolean(id),
  });
}

export function singleArticleErrorMessage(error: Error | null): string {
  if (!error) {
    return "";
  }
  return error instanceof HttpError
    ? error.message
    : "Unable to load this article.";
}
