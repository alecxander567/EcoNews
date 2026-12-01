export interface Article {
  id: string;
  title: string;
  summary: string;
  content: string;
  category: string;
  author: string;
  imageUrl?: string;
  publishedAt: string;
  readMinutes: number;
}

export interface ArticleCategory {
  id: string;
  name: string;
  description?: string;
}

export interface ArticleQuery {
  category?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface Paginated<T> {
  items: T[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}
