export class HttpError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = 'ERROR',
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'HttpError';
  }
}
