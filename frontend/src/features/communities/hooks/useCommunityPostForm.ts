import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import {
  communityPostSchema,
  type CommunityPostValues,
} from "../schemas/communityPost.schema";
import type { CommunityPost } from "../types/communities";
import { useCreateCommunityPost } from "./useCommunities";

/** Owns the post form, its validation, and the create mutation. */
export function useCommunityPostForm(
  communityId: string,
  onCreated: (post: CommunityPost) => void,
) {
  const createPost = useCreateCommunityPost(communityId);
  const form = useForm<CommunityPostValues>({
    resolver: zodResolver(communityPostSchema),
    defaultValues: { sourceUrl: "", title: "", content: "" },
  });

  const submit = form.handleSubmit((values) => {
    const sourceUrl = values.sourceUrl.trim();
    const title = values.title.trim();

    createPost.mutate(
      {
        content: values.content.trim(),
        ...(title ? { title } : {}),
        ...(sourceUrl ? { sourceUrl } : {}),
      },
      { onSuccess: onCreated },
    );
  });

  return {
    control: form.control,
    submit,
    isSubmitting: createPost.isPending,
    errorMessage: createPost.isError
      ? "The post could not be created. Check your connection and try again."
      : "",
  };
}
