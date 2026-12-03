import { zodResolver } from "@hookform/resolvers/zod";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useEffect } from "react";
import { useForm } from "react-hook-form";

import { authErrorMessage } from "../../auth/utils/errors";
import { friendsService } from "../../friends/services/friends.service";
import {
  editProfileSchema,
  type EditProfileValues,
} from "../schemas/profile.schema";

export interface EditProfileDefaults {
  displayName: string | null;
  bio: string | null;
  location: string | null;
  websiteUrl: string | null;
}

export function useEditProfileForm(profile?: EditProfileDefaults | null) {
  const queryClient = useQueryClient();
  const form = useForm<EditProfileValues>({
    resolver: zodResolver(editProfileSchema),
    defaultValues: {
      displayName: "",
      bio: "",
      location: "",
      websiteUrl: "",
    },
  });

  useEffect(() => {
    if (!profile || form.formState.isDirty) {
      return;
    }

    form.reset({
      displayName: profile.displayName ?? "",
      bio: profile.bio ?? "",
      location: profile.location ?? "",
      websiteUrl: profile.websiteUrl ?? "",
    });
  }, [form, profile]);

  const mutation = useMutation({
    mutationFn: (values: EditProfileValues) =>
      friendsService.updateMyProfile(values),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["auth", "me"] });
      router.back();
    },
    onError: () => {},
  });

  return {
    control: form.control,
    submit: form.handleSubmit((values) => mutation.mutate(values)),
    isSubmitting: mutation.isPending,
    errorMessage: mutation.isError
      ? authErrorMessage(
          mutation.error,
          "Unable to update your profile. Please try again.",
        )
      : "",
  };
}
