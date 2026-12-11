import { request } from "../../../lib/api/client";
import type {
  Article,
  ArticleAction,
  ArticleCategory,
  ArticleDetail,
  ArticleQuery,
  Paginated,
  UrlPreview,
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

  getById(id: string, signal?: AbortSignal): Promise<ArticleDetail> {
    return request<ArticleDetail>(`/articles/${encodeURIComponent(id)}`, {
      signal,
    });
  },

  getAction(id: string, signal?: AbortSignal): Promise<ArticleAction> {
    return request<ArticleAction>(
      `/articles/${encodeURIComponent(id)}/action`,
      { signal },
    );
  },

  listCategories(signal?: AbortSignal): Promise<ArticleCategory[]> {
    return request<ArticleCategory[]>("/articles/categories", { signal });
  },

  previewUrl(url: string, signal?: AbortSignal): Promise<UrlPreview> {
    return request<UrlPreview>("/articles/url-preview", {
      method: "POST",
      body: { url },
      signal,
    });
  },
};
