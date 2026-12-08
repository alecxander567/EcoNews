import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useForm } from "react-hook-form";

import { useAuthStore } from "../../../stores/auth.store";
import {
  resetPasswordSchema,
  type ResetPasswordValues,
} from "../schemas/resetPassword.schema";
import { authService } from "../services/auth.service";
import { sessionStorage } from "../services/session.storage";
import { authErrorMessage } from "../utils/errors";

export function useResetPasswordForm(token: string) {
  const router = useRouter();
  const queryClient = useQueryClient();
  const form = useForm<ResetPasswordValues>({
    resolver: zodResolver(resetPasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: ResetPasswordValues) =>
      authService.resetPassword(token, values.password),
    onSuccess: async () => {
      // The backend revoked every session, so the local one must go too.
      await sessionStorage.clearRefreshToken();
      queryClient.removeQueries();
      useAuthStore.getState().clearSession();
    },
  });

  return {
    control: form.control,
    submit: form.handleSubmit((values) => mutation.mutate(values)),
    isSubmitting: mutation.isPending,
    isSuccess: mutation.isSuccess,
    goToSignIn: () => router.replace("/sign-in"),
    errorMessage: mutation.isError
      ? authErrorMessage(
          mutation.error,
          "Unable to reset your password. Request a new code and try again.",
        )
      : "",
  };
}
