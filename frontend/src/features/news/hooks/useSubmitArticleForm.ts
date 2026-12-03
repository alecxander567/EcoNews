import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import { HttpError } from "../../../lib/api/client";
import {
  articleSubmissionSchema,
  type ArticleSubmissionValues,
} from "../schemas/submission.schema";
import { useSubmitArticle } from "./useSubmissions";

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
    defaultValues: { sourceUrl: "", proposedTitle: "" },
  });
  const mutation = useSubmitArticle();

  const submit = form.handleSubmit((values) => {
    mutation.mutate(
      {
        sourceUrl: values.sourceUrl,
        proposedTitle: values.proposedTitle?.trim() || undefined,
      },
      {
        onSuccess: () => form.reset({ sourceUrl: "", proposedTitle: "" }),
      },
    );
  });

  return {
    control: form.control,
    submit,
    isSubmitting: mutation.isPending,
    errorMessage: submissionErrorMessage(mutation.error),
    submission: mutation.data,
    isSubmitted: mutation.isSuccess,
  };
}
