// Sign-in link email sent through SendGrid's v3 API as a plain letter.
//
// This deployment sends from chris@ngunza.com, so the email follows the
// ngunza.com inbox rules for transactional mail (see lib/inbox-rules.js in
// ngunza-deploy): letter format with no buttons or cards, a text/plain part,
// categories on every send, no ASM group, and the postal address plus one
// line saying why the person got it.
//
// Used only when SENDGRID_API_KEY is set. Without it the stock Resend or SMTP
// providers in lib/auth.ts stay in charge.

export const LOGIN_FROM = Object.freeze({
  email: "chris@ngunza.com",
  name: "Chris | The Scaling Society",
});
export const LOGIN_CATEGORIES = Object.freeze(["openreply", "openreply-login"]);
export const LOGIN_SUBJECT = "Your OpenReply sign-in link";
const POSTAL_ADDRESS =
  "Kubisa LLC d/b/a The Scaling Society, 350 Lincoln Rd, Miami Beach, FL 33139";

const FONT =
  "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const WRAP_STYLE = `font-family:${FONT};font-size:16px;line-height:1.5;color:#222222;max-width:600px`;
const P_STYLE = "margin:0 0 16px";
const FOOTER_STYLE = "margin:32px 0 0;font-size:13px;line-height:1.5;color:#666666";

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export interface SendGridMailPayload {
  personalizations: { to: { email: string }[] }[];
  from: { email: string; name: string };
  subject: string;
  content: { type: string; value: string }[];
  categories: string[];
}

export function buildLoginEmail({
  to,
  url,
}: {
  to: string;
  url: string;
}): SendGridMailPayload {
  const host = new URL(url).host;
  const reason = `You got this because someone asked to sign in to ${host} with this email.`;

  const text = [
    "Hey there,",
    `Here's your link to sign in to OpenReply:\n${url}`,
    "It works once and expires in 24 hours. If you didn't ask for it, ignore this email.",
    "Chris",
    `${POSTAL_ADDRESS}\n${reason}`,
  ].join("\n\n") + "\n";

  const html =
    `<div style="${WRAP_STYLE}">\n` +
    `<p style="${P_STYLE}">Hey there,</p>\n` +
    `<p style="${P_STYLE}">Here's your link to sign in to OpenReply:<br>\n` +
    `<a href="${escapeHtml(url)}">${escapeHtml(url)}</a></p>\n` +
    `<p style="${P_STYLE}">It works once and expires in 24 hours. If you didn't ask for it, ignore this email.</p>\n` +
    `<p style="${P_STYLE}">Chris</p>\n` +
    `<p style="${FOOTER_STYLE}">${escapeHtml(POSTAL_ADDRESS)}<br>\n${escapeHtml(reason)}</p>\n` +
    `</div>`;

  return {
    personalizations: [{ to: [{ email: to }] }],
    from: { ...LOGIN_FROM },
    subject: LOGIN_SUBJECT,
    content: [
      { type: "text/plain", value: text },
      { type: "text/html", value: html },
    ],
    categories: [...LOGIN_CATEGORIES],
  };
}

export async function sendLoginEmail({
  to,
  url,
  apiKey,
  fetchImpl = fetch,
}: {
  to: string;
  url: string;
  apiKey: string;
  fetchImpl?: typeof fetch;
}): Promise<void> {
  const res = await fetchImpl("https://api.sendgrid.com/v3/mail/send", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(buildLoginEmail({ to, url })),
  });
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`SendGrid rejected the sign-in email (${res.status}): ${body.slice(0, 300)}`);
  }
}
