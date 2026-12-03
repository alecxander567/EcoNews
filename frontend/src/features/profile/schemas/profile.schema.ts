import { z } from "zod";

export const editProfileSchema = z
  .object({
    displayName: z
      .string()
      .trim()
      .min(1, "Display name is required.")
      .max(80, "Display name must be 80 characters or fewer.")
      .optional(),
    bio: z
      .string()
      .trim()
      .max(500, "Bio must be 500 characters or fewer.")
      .optional()
      .nullable(),
    location: z
      .string()
      .trim()
      .max(160, "Location must be 160 characters or fewer.")
      .optional()
      .nullable(),
    websiteUrl: z
      .string()
      .trim()
      .max(500, "Website URL must be 500 characters or fewer.")
      .optional()
      .nullable(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one profile field must be provided.",
  );

export type EditProfileValues = z.infer<typeof editProfileSchema>;