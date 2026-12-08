import { asyncHandler } from '../../shared/utils/async-handler';
import { sendSuccess } from '../../shared/utils/response';
import { authService } from './auth.service';
import type {
  ForgotPasswordInput,
  LogoutInput,
  RefreshTokenInput,
  ResetPasswordInput,
  SignInInput,
  SignUpInput,
  VerifyResetCodeInput,
} from './auth.validation';

const PASSWORD_RESET_REQUESTED_MESSAGE =
  'If an account exists for that email, a password reset link has been sent.';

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

export const forgotPassword = asyncHandler(async (_req, res) => {
  const input = res.locals.body as ForgotPasswordInput;
  await authService.requestPasswordReset(input);
  sendSuccess(res, { message: PASSWORD_RESET_REQUESTED_MESSAGE }, 202);
});

export const verifyResetCode = asyncHandler(async (_req, res) => {
  const input = res.locals.body as VerifyResetCodeInput;
  sendSuccess(res, await authService.verifyResetCode(input));
});

export const resetPassword = asyncHandler(async (_req, res) => {
  const input = res.locals.body as ResetPasswordInput;
  await authService.resetPassword(input);
  res.status(204).send();
});
