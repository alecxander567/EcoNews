import { z } from "zod";

export const verifyResetCodeSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Email is required.")
    .email("Enter a valid email address."),
  code: z
    .string()
    .trim()
    .regex(/^\d{6}$/, "Enter the 6-digit code from your email."),
});

export type VerifyResetCodeValues = z.infer<typeof verifyResetCodeSchema>;
