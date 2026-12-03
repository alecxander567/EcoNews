import { useMutation, useQueryClient } from "@tanstack/react-query";

import { interactionsService } from "../services/interactions.service";
import type {
  Article,
  ArticleDetail,
  Paginated,
  VoteType,
} from "../types/article";
import type { VoteSummary } from "../types/interactions";

function applyVote(
  queryClient: ReturnType<typeof useQueryClient>,
  summary: VoteSummary,
) {
  queryClient.setQueryData<ArticleDetail>(
    ["article", summary.articleId],
    (article) =>
      article
        ? {
            ...article,
            viewer: article.viewer
              ? { ...article.viewer, vote: summary.viewerVote }
              : article.viewer,
            stats: {
              ...article.stats,
              upvotes: summary.upvotes,
              downvotes: summary.downvotes,
              score: summary.score,
            },
          }
        : article,
  );

  queryClient.setQueriesData<Paginated<Article>>(
    { queryKey: ["articles"] },
    (data) =>
      data
        ? {
            ...data,
            items: data.items.map((article) =>
              article.id === summary.articleId && article.viewer
                ? {
                    ...article,
                    viewer: { ...article.viewer, vote: summary.viewerVote },
                  }
                : article,
            ),
          }
        : data,
  );
}

/**
 * Casting the same vote again removes it. The screen decides between
 * UP/DOWN/remove and this hook only owns the server mutation.
 */
export function useArticleVote(articleId: string) {
  const queryClient = useQueryClient();

  return useMutation<VoteSummary, Error, VoteType | null>({
    mutationFn: (vote) =>
      vote
        ? interactionsService.vote(articleId, vote)
        : interactionsService.removeVote(articleId),
    onSuccess: (summary) => applyVote(queryClient, summary),
  });
}
