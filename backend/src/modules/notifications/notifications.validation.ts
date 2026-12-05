import { z } from 'zod';

const parseBoolean = z.preprocess((value) => {
  if (value === undefined || value === null || value === '') {
    return undefined;
  }
  if (typeof value === 'boolean') {
    return value;
  }
  if (value === 'true') {
    return true;
  }
  if (value === 'false') {
    return false;
  }
  return value;
}, z.boolean().optional());

export const notificationListQuerySchema = z.object({
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
  unreadOnly: parseBoolean,
});

export const notificationIdParamsSchema = z.object({
  notificationId: z.string().uuid('A valid notification id is required.'),
});

export const registerPushTokenSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(10, 'A valid device push token is required.')
      .max(512, 'The device push token is too long.'),
    platform: z.enum(['ANDROID', 'IOS']),
    deviceId: z.string().trim().max(200).optional(),
  })
  .strict();

export const removePushTokenSchema = z
  .object({
    token: z
      .string()
      .trim()
      .min(10, 'A valid device push token is required.')
      .max(512, 'The device push token is too long.'),
  })
  .strict();

export type NotificationListQueryInput = z.infer<typeof notificationListQuerySchema>;
export type NotificationIdParamsInput = z.infer<typeof notificationIdParamsSchema>;
export type RegisterPushTokenInput = z.infer<typeof registerPushTokenSchema>;
export type RemovePushTokenInput = z.infer<typeof removePushTokenSchema>;
