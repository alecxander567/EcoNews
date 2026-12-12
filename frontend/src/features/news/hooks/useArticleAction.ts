import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { articlesService } from "../services/articles.service";
import type { ArticleAction } from "../types/article";

/** Owns server state for an article's "About this article" summary. */
export function useArticleAction(
  articleId: string,
): UseQueryResult<ArticleAction, Error> {
  return useQuery({
    queryKey: ["article", articleId, "action"] as const,
    queryFn: ({ signal }) => articlesService.getAction(articleId, signal),
    enabled: Boolean(articleId),
    // Surface provider errors immediately; the section offers its own retry.
    retry: false,
  });
}
