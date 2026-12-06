import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { HttpError } from "../../../lib/api/client";
import {
  articleSubmissionSchema,
  type ArticleSubmissionValues,
} from "../schemas/submission.schema";
import { useUrlPreview } from "./useArticles";
import { useSubmitArticle } from "./useSubmissions";

const EMPTY_FORM: ArticleSubmissionValues = {
  sourceUrl: "",
  proposedTitle: "",
  summary: "",
  imageUrl: undefined,
  categorySlug: undefined,
};

function submissionErrorMessage(error: Error | null): string {
  if (!error) {
    return "";
  }
  return error instanceof HttpError
    ? error.message
    : "Unable to submit this article. Please try again.";
}

export function useSubmitArticleForm() {
  const form = useForm<ArticleSubmissionValues>({
    resolver: zodResolver(articleSubmissionSchema),
    defaultValues: EMPTY_FORM,
  });
  const mutation = useSubmitArticle();
  const preview = useUrlPreview();

  /**
   * Best-effort metadata fetch: fills only empty fields so the author's edits
   * are never overwritten. The image is stored with the submission and shown
   * once an admin approves it.
   */
  const fetchPreview = async (rawUrl: string) => {
    const url = rawUrl.trim();

    if (!/^https?:\/\//i.test(url)) {
      return;
    }

    try {
      const data = await preview.mutateAsync(url);

      if (!form.getValues("proposedTitle")?.trim() && data.title) {
        form.setValue("proposedTitle", data.title.slice(0, 500));
      }

      if (!form.getValues("summary")?.trim() && data.summary) {
        form.setValue("summary", data.summary.slice(0, 2000));
      }

      form.setValue("imageUrl", data.imageUrl ?? undefined);
    } catch {
      // A failed preview must not block submission.
    }
  };

  const submit = form.handleSubmit((values) => {
    mutation.mutate(
      {
        sourceUrl: values.sourceUrl,
        proposedTitle: values.proposedTitle?.trim() || undefined,
        summary: values.summary?.trim() || undefined,
        imageUrl: values.imageUrl || undefined,
        categorySlug: values.categorySlug || undefined,
      },
      {
        onSuccess: () => {
          form.reset(EMPTY_FORM);
          preview.reset();
        },
      },
    );
  });

  return {
    control: form.control,
    watch: form.watch,
    setValue: form.setValue,
    submit,
    fetchPreview,
    removePreviewImage: () => form.setValue("imageUrl", undefined),
    isPreviewing: preview.isPending,
    previewError: preview.error,
    isSubmitting: mutation.isPending,
    errorMessage: submissionErrorMessage(mutation.error),
    submission: mutation.data,
    isSubmitted: mutation.isSuccess,
  };
}
