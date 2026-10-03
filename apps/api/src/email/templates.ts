/*
  Transactional emails, plain on purpose: a white page, system font, a few
  lines and one link. The earlier branded layout (sky gradient, big logo,
  card, capsule button) was sorted into Gmail's Promotions tab - a sign-in
  link has to land in the inbox, so it looks like the sign-in mails of
  Google, Slack or Notion do. Inline styles only - email clients ignore <style>.
*/

const escape = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] ?? c,
  );

function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(title)}</title></head>
<body style="margin:0;padding:24px 16px;background:#FFFFFF;font-family:-apple-system,'Segoe UI',Helvetica,Arial,sans-serif;font-size:15px;line-height:22px;color:#1F2937">
<div style="max-width:480px;margin:0 auto">${body}</div></body></html>`;
}

export function magicLinkEmail(link: string, ttlMinutes: number) {
  const subject = 'Sign in to Mooncatch';
  const html = layout(
    subject,
    `<p style="margin:0 0 16px">Hi,</p>
<p style="margin:0 0 16px">Tap the link below on your iPhone to sign in to Mooncatch. It works once and expires in ${ttlMinutes} minutes.</p>
<p style="margin:0 0 24px"><a href="${escape(link)}" style="display:inline-block;padding:10px 18px;background:#2E4677;color:#FFFFFF;text-decoration:none;border-radius:6px">Sign in to Mooncatch</a></p>
<p style="margin:0 0 16px;color:#4B5563">If you didn't ask to sign in, you can ignore this email - no one can get in without this link.</p>
<p style="margin:0;color:#6B7280;font-size:13px">Mooncatch</p>`,
  );
  const text = `Hi,\n\nTap this link on your iPhone to sign in to Mooncatch. It works once and expires in ${ttlMinutes} minutes:\n${link}\n\nIf you didn't ask to sign in, you can ignore this email - no one can get in without this link.\n\nMooncatch`;
  return { subject, html, text };
}

/** "Send to my phone" on the web interpreter: the App Store link, opened on the iPhone. */
export function sendToPhoneEmail(appStoreLink: string) {
  const subject = 'Your Mooncatch link';
  const html = layout(
    subject,
    `<p style="margin:0 0 16px">Hi,</p>
<p style="margin:0 0 16px">Here is Mooncatch for your iPhone, as you asked. Open this email on your phone and tap the link - tell your next dream out loud right after you wake up and see all three lenses, the key symbols and an image of your dream.</p>
<p style="margin:0 0 24px"><a href="${escape(appStoreLink)}" style="display:inline-block;padding:10px 18px;background:#2E4677;color:#FFFFFF;text-decoration:none;border-radius:6px">Get Mooncatch on the App Store</a></p>
<p style="margin:0 0 16px;color:#4B5563">You got this email because this address was entered on dreamerapp.io. If it wasn't you, ignore it - we won't write again unless you asked us to.</p>
<p style="margin:0;color:#6B7280;font-size:13px">Mooncatch</p>`,
  );
  const text = `Hi,\n\nHere is Mooncatch for your iPhone, as you asked. Open this email on your phone and tap the link:\n${appStoreLink}\n\nYou got this email because this address was entered on dreamerapp.io. If it wasn't you, ignore it - we won't write again unless you asked us to.\n\nMooncatch`;
  return { subject, html, text };
}

/** The Android waitlist on the web interpreter: one confirmation, then one email at launch. */
export function androidWaitlistEmail() {
  const subject = "You're on the Mooncatch Android waitlist";
  const html = layout(
    subject,
    `<p style="margin:0 0 16px">Hi,</p>
<p style="margin:0 0 16px">Thanks for your interest in Mooncatch. It is on iPhone for now - we'll email you once when it comes to Android.</p>
<p style="margin:0 0 16px;color:#4B5563">You got this email because this address was entered on dreamerapp.io. If it wasn't you, ignore it.</p>
<p style="margin:0;color:#6B7280;font-size:13px">Mooncatch</p>`,
  );
  const text = `Hi,\n\nThanks for your interest in Mooncatch. It is on iPhone for now - we'll email you once when it comes to Android.\n\nYou got this email because this address was entered on dreamerapp.io. If it wasn't you, ignore it.\n\nMooncatch`;
  return { subject, html, text };
}
