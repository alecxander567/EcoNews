import { HttpError } from "../../../lib/api/client";

export function authErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof HttpError) {
    return error.message;
  }

  return fallback;
}
