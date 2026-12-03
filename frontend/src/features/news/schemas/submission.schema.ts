import { z } from "zod";

export const articleSubmissionSchema = z.object({
  sourceUrl: z
    .string()
    .trim()
    .min(1, "An article URL is required.")
    .max(2048, "Article URLs are limited to 2048 characters.")
    .url("Enter a valid URL.")
    .refine(
      (value) => /^https?:\/\//i.test(value),
      "Only HTTP or HTTPS URLs are accepted.",
    ),
  proposedTitle: z
    .string()
    .trim()
    .max(500, "Titles are limited to 500 characters.")
    .optional(),
});

export type ArticleSubmissionValues = z.infer<typeof articleSubmissionSchema>;
