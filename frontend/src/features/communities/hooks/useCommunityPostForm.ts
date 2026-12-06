import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { HttpError } from "../../../lib/api/client";
import { useUrlPreview } from "../../news/hooks/useArticles";
import {
  communityPostSchema,
  type CommunityPostValues,
} from "../schemas/communityPost.schema";
import type { CommunityPost } from "../types/communities";
import { useCreateCommunityPost } from "./useCommunities";

const EMPTY_FORM: CommunityPostValues = {
  sourceUrl: "",
  title: "",
  content: "",
  imageUrl: undefined,
};

function postErrorMessage(error: Error | null): string {
  if (!error) {
    return "";
  }
  return error instanceof HttpError
    ? error.message
    : "The post could not be created. Check your connection and try again.";
}

/** Owns the post form, link preview fetching, validation, and create mutation. */
export function useCommunityPostForm(
  communityId: string,
  onCreated: (post: CommunityPost) => void,
) {
  const createPost = useCreateCommunityPost(communityId);
  const preview = useUrlPreview();
  const form = useForm<CommunityPostValues>({
    resolver: zodResolver(communityPostSchema),
    defaultValues: EMPTY_FORM,
  });

  /**
   * Best-effort metadata fetch: fills only empty fields so the author's edits
   * are never overwritten.
   */
  const fetchPreview = async (rawUrl: string) => {
    const url = rawUrl.trim();

    if (!/^https?:\/\//i.test(url)) {
      return;
    }

    try {
      const data = await preview.mutateAsync(url);

      if (!form.getValues("title")?.trim() && data.title) {
        form.setValue("title", data.title.slice(0, 240));
      }

      if (!form.getValues("content")?.trim() && data.summary) {
        form.setValue("content", data.summary.slice(0, 10_000));
      }

      form.setValue("imageUrl", data.imageUrl ?? undefined);
    } catch {
      // A failed preview must not block posting.
    }
  };

  const submit = form.handleSubmit((values) => {
    const sourceUrl = values.sourceUrl.trim();
    const title = values.title.trim();
    const imageUrl = values.imageUrl?.trim();

    createPost.mutate(
      {
        content: values.content.trim(),
        ...(title ? { title } : {}),
        ...(sourceUrl ? { sourceUrl } : {}),
        ...(imageUrl ? { imageUrl } : {}),
      },
      {
        onSuccess: (post) => {
          form.reset(EMPTY_FORM);
          preview.reset();
          onCreated(post);
        },
      },
    );
  });

  return {
    control: form.control,
    watch: form.watch,
    submit,
    fetchPreview,
    removePreviewImage: () => form.setValue("imageUrl", undefined),
    isPreviewing: preview.isPending,
    previewError: preview.error,
    isSubmitting: createPost.isPending,
    errorMessage: postErrorMessage(createPost.error),
  };
}
