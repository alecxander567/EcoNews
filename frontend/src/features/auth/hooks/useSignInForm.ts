import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Platform } from "react-native";

import { useAuthStore } from "../../../stores/auth.store";
import { signInSchema, type SignInValues } from "../schemas/signIn.schema";
import { authService } from "../services/auth.service";
import { sessionStorage } from "../services/session.storage";
import { authErrorMessage } from "../utils/errors";

export function useSignInForm() {
  const queryClient = useQueryClient();
  const form = useForm<SignInValues>({
    resolver: zodResolver(signInSchema),
    defaultValues: { email: "", password: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: SignInValues) =>
      authService.signIn({
        ...values,
        deviceName: Platform.OS,
      }),
    onSuccess: async (result) => {
      await sessionStorage.setRefreshToken(result.tokens.refreshToken);
      // A previous session may still have cached account data; a different
      // account must never render it.
      queryClient.removeQueries();
      useAuthStore.getState().setAuthenticated(result.tokens.accessToken);
      queryClient.setQueryData(["auth", "me"], result.user);
    },
  });

  return {
    control: form.control,
    submit: form.handleSubmit((values) => mutation.mutate(values)),
    isSubmitting: mutation.isPending,
    errorMessage: mutation.isError
      ? authErrorMessage(mutation.error, "Unable to sign in. Please try again.")
      : "",
  };
}
