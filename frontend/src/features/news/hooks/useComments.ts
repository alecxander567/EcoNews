import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";

import { interactionsService } from "../services/interactions.service";

const commentsKey = (articleId: string, limit: number) =>
  ["comments", articleId, limit] as const;

export function useComments(articleId: string, limit = 20) {
  const query = useInfiniteQuery({
    queryKey: commentsKey(articleId, limit),
    queryFn: ({ pageParam, signal }) =>
      interactionsService.listComments(
        articleId,
        { page: pageParam, limit },
        signal,
      ),
    initialPageParam: 1,
    getNextPageParam: (lastPage) =>
      lastPage.page < lastPage.totalPages ? lastPage.page + 1 : undefined,
    enabled: Boolean(articleId),
  });

  const comments = query.data?.pages.flatMap((page) => page.items) ?? [];
  const total = query.data?.pages[0]?.total ?? 0;

  return {
    ...query,
    comments,
    total,
    currentPage: query.data?.pages.length ?? 0,
    totalPages: query.data?.pages[0]?.totalPages ?? 1,
  };
}

function invalidateComments(
  queryClient: ReturnType<typeof useQueryClient>,
  articleId: string,
) {
  void queryClient.invalidateQueries({ queryKey: ["comments", articleId] });
  void queryClient.invalidateQueries({ queryKey: ["article", articleId] });
}

export function useCreateComment(articleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { content: string; parentCommentId?: string }) =>
      interactionsService.createComment(articleId, input),
    onSuccess: () => invalidateComments(queryClient, articleId),
  });
}

export function useUpdateComment(articleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: { commentId: string; content: string }) =>
      interactionsService.updateComment(
        articleId,
        input.commentId,
        input.content,
      ),
    onSuccess: () => invalidateComments(queryClient, articleId),
  });
}

export function useDeleteComment(articleId: string) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (commentId: string) =>
      interactionsService.deleteComment(articleId, commentId),
    onSuccess: () => invalidateComments(queryClient, articleId),
  });
}
