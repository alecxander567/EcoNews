import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation } from "@tanstack/react-query";
import { useRouter } from "expo-router";
import { useForm } from "react-hook-form";

import {
  verifyResetCodeSchema,
  type VerifyResetCodeValues,
} from "../schemas/verifyResetCode.schema";
import { authService } from "../services/auth.service";
import { authErrorMessage } from "../utils/errors";

export function useVerifyResetCodeForm(initialEmail: string) {
  const router = useRouter();
  const form = useForm<VerifyResetCodeValues>({
    resolver: zodResolver(verifyResetCodeSchema),
    defaultValues: { email: initialEmail, code: "" },
  });

  const mutation = useMutation({
    mutationFn: (values: VerifyResetCodeValues) =>
      authService.verifyResetCode(values.email.trim(), values.code.trim()),
    onSuccess: (result) => {
      router.push({
        pathname: "/new-password",
        params: { token: result.resetToken },
      });
    },
  });

  return {
    control: form.control,
    submit: form.handleSubmit((values) => mutation.mutate(values)),
    isSubmitting: mutation.isPending,
    errorMessage: mutation.isError
      ? authErrorMessage(
          mutation.error,
          "That code could not be verified. Request a new code and try again.",
        )
      : "",
  };
}
