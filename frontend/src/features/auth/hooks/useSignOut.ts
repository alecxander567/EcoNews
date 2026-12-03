import { useMutation, useQueryClient } from "@tanstack/react-query";

import { useAuthStore } from "../../../stores/auth.store";
import { authService } from "../services/auth.service";
import { sessionStorage } from "../services/session.storage";

export function useSignOut() {
  const queryClient = useQueryClient();

  const mutation = useMutation({
    mutationFn: async () => {
      const refreshToken = await sessionStorage.getRefreshToken();

      // Clear local state first so sign-out cannot be blocked by the network.
      await sessionStorage.clearRefreshToken();
      useAuthStore.getState().clearSession();
      // Every cached query may hold account-scoped data (friends, requests,
      // search results, bookmark state), so none of it may survive sign-out.
      queryClient.removeQueries();

      if (!refreshToken) {
        return;
      }

      try {
        await authService.logout(refreshToken);
      } catch {
        // The server session expires on its own; local sign-out already succeeded.
      }
    },
  });

  return {
    signOut: () => mutation.mutate(),
    isSigningOut: mutation.isPending,
  };
}
