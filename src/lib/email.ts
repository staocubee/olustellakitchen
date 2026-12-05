import nodemailer, { type Transporter } from "nodemailer";

/**
 * Outgoing email over SMTP. Works with any provider — the mailbox that comes
 * with your domain (cPanel), Gmail with an app password, Resend, Brevo, etc.
 *
 *   SMTP_HOST, SMTP_PORT (465 or 587), SMTP_USER, SMTP_PASS, EMAIL_FROM
 */
export function emailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.EMAIL_FROM);
}

let transporter: Transporter | null = null;

function getTransporter() {
  if (transporter) return transporter;
  const port = Number(process.env.SMTP_PORT ?? 587);
  transporter = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465, // 465 = implicit TLS; 587 upgrades with STARTTLS
    auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS ?? "" } : undefined,
    connectionTimeout: 10_000,
    greetingTimeout: 10_000,
    socketTimeout: 15_000,
  });
  return transporter;
}

/** Sends an email. Never throws — returns false if email is not set up or the send failed. */
export async function sendEmail(message: { to: string | string[]; subject: string; text: string; html?: string }) {
  if (!emailConfigured()) return false;
  try {
    await getTransporter().sendMail({ from: process.env.EMAIL_FROM, ...message });
    return true;
  } catch (error) {
    console.error("Email send failed", error);
    return false;
  }
}

export function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);
}

/** Absolute URL of the site, taken from configuration (never from request headers). */
export function siteUrl() {
  const explicit = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, "");
  if (explicit) return explicit;
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  if (process.env.VERCEL_URL) return `https://${process.env.VERCEL_URL}`;
  return "http://localhost:3000";
}

/** Minimal branded wrapper so alert emails read well on a phone. */
export function emailLayout(title: string, bodyHtml: string, button?: { label: string; href: string }) {
  return `<!doctype html><html><body style="margin:0;background:#f1e9da;font-family:Arial,Helvetica,sans-serif;color:#1d1a17">
<div style="max-width:560px;margin:0 auto;padding:24px 16px">
  <div style="background:#1d1a17;color:#faf6ee;padding:18px 22px;border-radius:12px 12px 0 0;font-size:18px;font-weight:bold">${escapeHtml(title)}</div>
  <div style="background:#ffffff;padding:22px;border-radius:0 0 12px 12px;font-size:15px;line-height:1.55">
    ${bodyHtml}
    ${button ? `<p style="margin:24px 0 4px"><a href="${escapeHtml(button.href)}" style="display:inline-block;background:#b9502d;color:#ffffff;text-decoration:none;font-weight:bold;padding:12px 22px;border-radius:999px">${escapeHtml(button.label)}</a></p>` : ""}
  </div>
</div></body></html>`;
}
