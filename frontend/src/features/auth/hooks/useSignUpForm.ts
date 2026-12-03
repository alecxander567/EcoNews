import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { useForm } from "react-hook-form";
import { Platform } from "react-native";

import { useAuthStore } from "../../../stores/auth.store";
import { signUpSchema, type SignUpValues } from "../schemas/signUp.schema";
import { authService } from "../services/auth.service";
import { sessionStorage } from "../services/session.storage";
import { authErrorMessage } from "../utils/errors";

export function useSignUpForm() {
  const queryClient = useQueryClient();
  const form = useForm<SignUpValues>({
    resolver: zodResolver(signUpSchema),
    defaultValues: {
      email: "",
      username: "",
      displayName: "",
      password: "",
    },
  });

  const mutation = useMutation({
    mutationFn: (values: SignUpValues) =>
      authService.signUp({
        ...values,
        deviceName: Platform.OS,
      }),
    onSuccess: async (result) => {
      await sessionStorage.setRefreshToken(result.tokens.refreshToken);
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
      ? authErrorMessage(
          mutation.error,
          "Unable to create your account. Please try again.",
        )
      : "",
  };
}
