import type { EmailMessage } from '../../infrastructure/email/email.types';

interface PasswordResetEmailInput {
  to: string;
  code: string;
  expiresInMinutes: number;
}

/** Password reset code email. Kept separate so the provider stays vendor-agnostic. */
export function buildPasswordResetEmail({
  to,
  code,
  expiresInMinutes,
}: PasswordResetEmailInput): EmailMessage {
  const subject = 'Your EcoNews password reset code';
  const intro = 'We received a request to reset the password for your EcoNews account.';
  const instruction =
    'Open EcoNews, choose "Forgot password?", then "Enter a reset code" and paste this code:';
  const expiry = `This code expires in ${expiresInMinutes} minute${
    expiresInMinutes === 1 ? '' : 's'
  } and can be used once. Five incorrect attempts invalidate it.`;
  const ignore = 'If you did not request this, you can safely ignore this email.';

  const text = [intro, '', instruction, '', code, '', expiry, ignore, '', 'EcoNews'].join('\n');

  const html = `<!doctype html>
<html lang="en">
  <body style="margin:0;padding:24px;background:#F4F8F6;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#17211E;">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;margin:0 auto;background:#FFFFFF;border-radius:16px;padding:32px;">
      <tr>
        <td>
          <p style="margin:0 0 8px;font-size:11px;font-weight:800;letter-spacing:1.2px;color:#135E4B;">ECONEWS</p>
          <h1 style="margin:0 0 16px;font-size:24px;line-height:1.25;color:#17211E;">${subject}</h1>
          <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4B5B55;">${intro}</p>
          <p style="margin:0 0 12px;font-size:14px;line-height:1.6;color:#4B5B55;">${instruction}</p>
          <p style="margin:0 0 24px;padding:16px 20px;background:#F4F8F6;border-radius:10px;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:30px;font-weight:700;letter-spacing:8px;color:#135E4B;">${code}</p>
          <p style="margin:0 0 16px;font-size:13px;line-height:1.6;color:#4B5B55;">${expiry}</p>
          <p style="margin:0;font-size:13px;line-height:1.6;color:#4B5B55;">${ignore}</p>
        </td>
      </tr>
    </table>
  </body>
</html>`;

  return { to, subject, html, text };
}
