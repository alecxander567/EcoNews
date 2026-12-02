import { useQuery, type UseQueryResult } from "@tanstack/react-query";

import { articlesService } from "../services/articles.service";
import type { ArticleCategory } from "../types/article";

export function useCategories(): UseQueryResult<ArticleCategory[], Error> {
  return useQuery({
    queryKey: ["article-categories"] as const,
    queryFn: ({ signal }) => articlesService.listCategories(signal),
  });
}
