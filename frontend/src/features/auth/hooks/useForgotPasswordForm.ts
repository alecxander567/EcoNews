import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useForm } from "react-hook-form";

import {
  forgotPasswordSchema,
  type ForgotPasswordValues,
} from "../schemas/forgotPassword.schema";
import { authService } from "../services/auth.service";
import { authErrorMessage } from "../utils/errors";

export function useForgotPasswordForm() {
  const form = useForm<ForgotPasswordValues>({
    resolver: zodResolver(forgotPasswordSchema),
    defaultValues: { email: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: ForgotPasswordValues) =>
      authService.requestPasswordReset(values.email.trim()),
  });

  return {
    control: form.control,
    submit: form.handleSubmit((values) => mutation.mutate(values)),
    isSubmitting: mutation.isPending,
    isSent: mutation.isSuccess,
    sentEmail: mutation.variables?.email.trim() ?? "",
    errorMessage: mutation.isError
      ? authErrorMessage(
          mutation.error,
          "Unable to send the reset email. Please try again.",
        )
      : "",
  };
}
