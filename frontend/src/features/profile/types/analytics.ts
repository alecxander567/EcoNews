export interface CategoryInterest {
  id: string;
  name: string;
  slug: string;
  reads: number;
  bookmarks: number;
  totalInteractions: number;
  sharePercent: number;
}

export interface UserProfileAnalytics {
  articlesReadCount: number;
  totalViewsCount: number;
  bookmarkedCount: number;
  recentReads30d: number;
  topCategory: {
    id: string;
    name: string;
    slug: string;
  } | null;
  categories: CategoryInterest[];
}
