/*
  Emails in the Dreamer look: a pale morning sky, the italic serif logo, one
  navy capsule button. Inline styles only - email clients ignore <style>.
*/

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title></head>
<body style="margin:0;padding:0;background:#EEF4FB;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;color:#1E2A4A">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:linear-gradient(180deg,#9CC3EE 0%,#C9DDF4 45%,#EEF4FB 100%)">
<tr><td align="center" style="padding:48px 20px 64px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:440px">
<tr><td align="center" style="font-family:Georgia,'Times New Roman',serif;font-style:italic;font-weight:600;font-size:40px;color:#FFFFFF;text-shadow:0 2px 14px rgba(70,110,180,.35);padding-bottom:28px">Dreamer</td></tr>
<tr><td style="background:rgba(255,255,255,.82);border:1px solid #FFFFFF;border-radius:24px;padding:28px 24px;box-shadow:0 10px 28px rgba(80,110,170,.12)">${body}</td></tr>
<tr><td align="center" style="font-size:12px;line-height:18px;color:#4B587A;padding-top:20px">Dreamer - your dream journal. You got this email because someone asked to sign in with this address. If it was not you, ignore it.</td></tr>
</table></td></tr></table></body></html>`;
}

export function magicLinkEmail(link: string, ttlMinutes: number) {
  const subject = 'Your Dreamer sign-in link';
  const html = layout(
    subject,
    `<h1 style="margin:0 0 8px;font-size:24px;line-height:30px;font-weight:500;color:#1E2A4A">Open your journal</h1>
<p style="margin:0 0 24px;font-size:15px;line-height:22px;color:#3A4666">Tap the button on your iPhone to sign in to Dreamer. The link works once and expires in ${ttlMinutes} minutes.</p>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="border-radius:999px;background:#2E4677">
<a href="${escape(link)}" style="display:block;padding:17px 24px;font-size:16px;font-weight:500;color:#FFFFFF;text-decoration:none">Sign in to Dreamer</a></td></tr></table>`,
  );
  const text = `Open your journal\n\nTap this link on your iPhone to sign in to Dreamer (it works once and expires in ${ttlMinutes} minutes):\n${link}\n\nIf you did not ask for it, ignore this email.`;
  return { subject, html, text };
}
