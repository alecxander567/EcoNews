import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";

import { interactionsService } from "../services/interactions.service";
import type { PaginatedSubmissions } from "../types/interactions";

const mySubmissionsKey = (page: number, limit: number) =>
  ["submissions", "mine", page, limit] as const;

export function useMySubmissions(page = 1, limit = 10) {
  return useQuery<PaginatedSubmissions, Error>({
    queryKey: mySubmissionsKey(page, limit),
    queryFn: ({ signal }) =>
      interactionsService.listMySubmissions({ page, limit }, signal),
  });
}

export function useSubmitArticle() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (input: {
      sourceUrl: string;
      proposedTitle?: string;
      summary?: string;
      imageUrl?: string;
      categorySlug?: string;
    }) => interactionsService.submitArticle(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({
        queryKey: ["submissions", "mine"],
      });
    },
  });
}
