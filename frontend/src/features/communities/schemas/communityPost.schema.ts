import { z } from "zod";

const sourceLink = z
  .string()
  .trim()
  .max(2048, "Source links are limited to 2048 characters.")
  .refine(
    (value) => !value || /^https?:\/\/[^\s]+$/i.test(value),
    "Enter a valid HTTP or HTTPS link.",
  );

export const communityPostSchema = z.object({
  sourceUrl: sourceLink,
  title: z.string().trim().max(240, "Titles are limited to 240 characters."),
  content: z
    .string()
    .trim()
    .min(1, "Write something to share.")
    .max(10_000, "Posts are limited to 10,000 characters."),
  imageUrl: z
    .string()
    .trim()
    .max(2048, "Image URLs are limited to 2048 characters.")
    .url("Enter a valid image URL.")
    .refine(
      (value) => /^https?:\/\//i.test(value),
      "Only HTTP or HTTPS URLs are accepted.",
    )
    .optional(),
});

export type CommunityPostValues = z.infer<typeof communityPostSchema>;
