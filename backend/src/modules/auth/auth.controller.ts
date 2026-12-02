import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import { authService } from './auth.service';
import type { LogoutInput, RefreshTokenInput, SignInInput, SignUpInput } from './auth.validation';

export const signUp = asyncHandler(async (_req, res) => {
  const input = res.locals.body as SignUpInput;
  sendSuccess(res, await authService.signUp(input), 201);
});

export const login = asyncHandler(async (_req, res) => {
  const input = res.locals.body as SignInInput;
  sendSuccess(res, await authService.signIn(input));
});

export const refresh = asyncHandler(async (_req, res) => {
  const input = res.locals.body as RefreshTokenInput;
  sendSuccess(res, await authService.refresh(input));
});

export const logout = asyncHandler(async (_req, res) => {
  const input = res.locals.body as LogoutInput;
  await authService.logout(input);
  res.status(204).send();
});
