import "server-only";
import { Resend } from "resend";
import { env } from "@/backend/env";

/* -------------------------------------------------------------------------------------------- */
/* Resend client and sender, then the welcome email (sent once, after a sign-up is confirmed)    */
/* -------------------------------------------------------------------------------------------- */

const resend = new Resend(env.RESEND_API_KEY);

const WELCOME_FROM = "AyurShuddhi Wellness <no-reply@ayurshuddhiwellness.com>";
const WELCOME_SUBJECT = "Welcome to AyurShuddhi Wellness";
const BOOK_PATH = "/book";

const WELCOME = {
  preview: "Your email is confirmed and your account is now active.",
  heading: "Your account is ready",
  intro:
    "Welcome to AyurShuddhi Wellness. Your email is confirmed and your account is now active. Here is what you can do:",
  benefits: [
    {
      title: "Request a consultation online",
      text: "choose a service and a preferred time, and our team will contact you to arrange your visit.",
    },
    {
      title: "Save your details once",
      text: "your name and phone number stay on your profile, so you never retype them.",
    },
    {
      title: "Reach the clinic directly",
      text: "send us a message through the Contact page whenever you have a question.",
    },
    {
      title: "Manage it all in one place",
      text: "view and update your profile anytime from your portal.",
    },
  ],
  button: "Request a consultation",
  reason: "You received this email because you created an account on ayurshuddhiwellness.com.",
  footer: "AyurShuddhi Wellness · Greater Noida",
} as const;

/* Palette and type, inline because email clients ignore stylesheets. */
const COLOR = {
  page: "#FAF8F5",
  card: "#FFFFFF",
  border: "#E8E4DC",
  sage: "#3F5E50",
  text: "#1E2220",
  muted: "#6B6F6C",
} as const;
const HEADING_FONT = "Newsreader, Georgia, 'Times New Roman', serif";
const BODY_FONT = "'Open Sans', Arial, Helvetica, sans-serif";

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function sentence(value: string): string {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

function welcomeHtml(bookUrl: string): string {
  const benefits = WELCOME.benefits
    .map(
      ({ title, text }) => `
          <tr>
            <td style="padding:0 32px 16px 32px;font-family:${BODY_FONT};font-size:15px;line-height:24px;color:${COLOR.text};">
              <strong style="font-weight:700;">${escapeHtml(title)}</strong><br>${escapeHtml(sentence(text))}
            </td>
          </tr>`,
    )
    .join("");

  // Zero-width non-joiners and non-breaking spaces stop clients from pulling body text into the preview.
  const previewPadding = "&#8204;&nbsp;".repeat(60);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <meta name="color-scheme" content="light">
    <meta name="supported-color-schemes" content="light">
    <title>${escapeHtml(WELCOME_SUBJECT)}</title>
  </head>
  <body style="margin:0;padding:0;background-color:${COLOR.page};">
    <div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;font-size:1px;line-height:1px;color:${COLOR.page};mso-hide:all;">${escapeHtml(WELCOME.preview)}${previewPadding}</div>
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLOR.page}" style="background-color:${COLOR.page};">
      <tr>
        <td align="center" style="padding:32px 16px;">
          <table role="presentation" width="560" cellpadding="0" cellspacing="0" border="0" bgcolor="${COLOR.card}" style="width:100%;max-width:560px;background-color:${COLOR.card};border:1px solid ${COLOR.border};border-radius:8px;border-collapse:separate;">
            <tr>
              <td style="padding:32px 32px 8px 32px;font-family:${HEADING_FONT};font-size:15px;font-weight:700;letter-spacing:4px;text-transform:uppercase;color:${COLOR.sage};">AYURSHUDDHI</td>
            </tr>
            <tr>
              <td style="padding:8px 32px 0 32px;">
                <h1 style="margin:0;font-family:${HEADING_FONT};font-size:32px;line-height:40px;font-weight:600;color:${COLOR.text};">${escapeHtml(WELCOME.heading)}</h1>
              </td>
            </tr>
            <tr>
              <td style="padding:16px 32px 20px 32px;font-family:${BODY_FONT};font-size:16px;line-height:26px;color:${COLOR.text};">${escapeHtml(WELCOME.intro)}</td>
            </tr>${benefits}
            <tr>
              <td style="padding:8px 32px 32px 32px;">
                <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                  <tr>
                    <td bgcolor="${COLOR.sage}" style="background-color:${COLOR.sage};border-radius:6px;">
                      <a href="${escapeHtml(bookUrl)}" style="display:inline-block;padding:14px 28px;font-family:${BODY_FONT};font-size:16px;line-height:20px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:6px;">${escapeHtml(WELCOME.button)}</a>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
            <tr>
              <td style="padding:20px 32px 28px 32px;border-top:1px solid ${COLOR.border};font-family:${BODY_FONT};font-size:13px;line-height:20px;color:${COLOR.muted};">
                ${escapeHtml(WELCOME.reason)}<br>${escapeHtml(WELCOME.footer).replace("·", "&middot;")}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function welcomeText(bookUrl: string): string {
  const benefits = WELCOME.benefits.map(({ title, text }) => `- ${title}: ${text}`).join("\n");
  return [
    "AYURSHUDDHI",
    "",
    WELCOME.heading,
    "",
    WELCOME.intro,
    "",
    benefits,
    "",
    `${WELCOME.button}: ${bookUrl}`,
    "",
    "--",
    WELCOME.reason,
    WELCOME.footer,
  ].join("\n");
}

/** `error` is a short code (e.g. "validation_error"), never the provider's message, so it is safe to log and store. */
export type EmailResult = { ok: true; id: string } | { ok: false; error: string };

/** CR and LF would let a value end its header line and start a new one (Bcc:, ...). */
const oneLine = (value: string) => value.replace(/[\r\n]+/g, " ").trim();

export type OutgoingEmail = { to: string; subject: string; text: string; replyTo?: string };

/**
 * Sends a plain-text email through Resend (no HTML, so nothing user-supplied is interpreted).
 * `to`, `subject` and `replyTo` have CR/LF stripped; `text` is the body and may hold user text.
 * Never throws and returns only a provider code, never the message or any address.
 */
export async function sendEmail({
  to,
  subject,
  text,
  replyTo,
}: OutgoingEmail): Promise<EmailResult> {
  try {
    const { data, error } = await resend.emails.send({
      from: WELCOME_FROM,
      to: oneLine(to),
      subject: oneLine(subject),
      text,
      ...(replyTo ? { replyTo: oneLine(replyTo) } : {}),
    });
    if (error || !data) return { ok: false, error: error?.name ?? "send_failed" };
    return { ok: true, id: data.id };
  } catch {
    return { ok: false, error: "send_failed" };
  }
}

/**
 * Sends the welcome email to a member whose address was just confirmed. `siteUrl` is the public
 * origin used for the booking link. Never throws: a failed email must not affect sign-in.
 */
export async function sendWelcomeEmail({
  to,
  siteUrl,
  idempotencyKey,
}: {
  to: string;
  siteUrl: string;
  idempotencyKey?: string;
}): Promise<EmailResult> {
  let bookUrl: string;
  try {
    bookUrl = `${new URL(siteUrl).origin}${BOOK_PATH}`;
  } catch {
    return { ok: false, error: "invalid_site_url" };
  }

  try {
    const { data, error } = await resend.emails.send(
      {
        from: WELCOME_FROM,
        to,
        subject: WELCOME_SUBJECT,
        html: welcomeHtml(bookUrl),
        text: welcomeText(bookUrl),
      },
      // The welcome transaction reserves the web DB connection until this send finishes.
      { idempotencyKey, signal: AbortSignal.timeout(5_000) },
    );
    if (error || !data) return { ok: false, error: error?.name ?? "send_failed" };
    return { ok: true, id: data.id };
  } catch {
    return { ok: false, error: "send_failed" };
  }
}
