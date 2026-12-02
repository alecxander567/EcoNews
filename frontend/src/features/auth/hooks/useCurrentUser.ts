import { useQuery } from "@tanstack/react-query";

import { useAuthStore } from "../../../stores/auth.store";
import { authService } from "../services/auth.service";

const authMeQueryKey = ["auth", "me"] as const;

export function useCurrentUser() {
  const status = useAuthStore((state) => state.status);

  return useQuery({
    queryKey: authMeQueryKey,
    queryFn: ({ signal }) => authService.getCurrentUser(signal),
    enabled: status === "authenticated",
  });
}
