import { z } from 'zod';

const emailSchema = z.string().trim().min(3).max(320).email('Enter a valid email address.');
const passwordSchema = z.string().min(8, 'Password must be at least 8 characters.').max(128);
const deviceNameSchema = z.string().trim().max(160).optional();
const deviceIdSchema = z.string().trim().max(200).optional();
const refreshTokenSchema = z.string().trim().min(20).max(500);

export const signUpSchema = z
  .object({
    email: emailSchema,
    password: passwordSchema,
    username: z
      .string()
      .trim()
      .min(3, 'Username must be at least 3 characters.')
      .max(30)
      .regex(/^[a-zA-Z0-9_]+$/, 'Use letters, numbers, and underscores only.'),
    displayName: z.string().trim().min(1, 'Display name is required.').max(80),
    deviceName: deviceNameSchema,
    deviceId: deviceIdSchema,
  })
  .strict();

export const signInSchema = z
  .object({
    email: emailSchema,
    password: z.string().min(1, 'Password is required.').max(128),
    deviceName: deviceNameSchema,
    deviceId: deviceIdSchema,
  })
  .strict();

export const refreshTokenRequestSchema = z
  .object({
    refreshToken: refreshTokenSchema,
    deviceName: deviceNameSchema,
    deviceId: deviceIdSchema,
  })
  .strict();

export const logoutSchema = z
  .object({
    refreshToken: refreshTokenSchema,
  })
  .strict();

export type SignUpInput = z.infer<typeof signUpSchema>;
export type SignInInput = z.infer<typeof signInSchema>;
export type RefreshTokenInput = z.infer<typeof refreshTokenRequestSchema>;
export type LogoutInput = z.infer<typeof logoutSchema>;
