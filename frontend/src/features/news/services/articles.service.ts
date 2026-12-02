import { request } from "../../../lib/api/client";
import type {
  Article,
  ArticleCategory,
  ArticleQuery,
  Paginated,
} from "../types/article";

/** API calls only. No UI state or presentation logic lives here. */
export const articlesService = {
  list(
    query: ArticleQuery = {},
    signal?: AbortSignal,
  ): Promise<Paginated<Article>> {
    return request<Paginated<Article>>("/articles", {
      query: { ...query },
      signal,
    });
  },

  getById(id: string, signal?: AbortSignal): Promise<Article> {
    return request<Article>(`/articles/${encodeURIComponent(id)}`, { signal });
  },

  listCategories(signal?: AbortSignal): Promise<ArticleCategory[]> {
    return request<ArticleCategory[]>("/categories", { signal });
  },
};
