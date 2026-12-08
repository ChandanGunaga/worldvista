import nodemailer from "nodemailer";
import { env } from "./env";
import type { OtpPurpose } from "@prisma/client";

const transport = env.smtp.host
  ? nodemailer.createTransport({
      host: env.smtp.host,
      port: env.smtp.port,
      secure: env.smtp.port === 465,
      auth: env.smtp.user ? { user: env.smtp.user, pass: env.smtp.pass } : undefined,
    })
  : null;

/**
 * Sends an email through configured SMTP or Brevo. In development without
 * either provider, the message is printed to the console.
 */
export async function sendMail(to: string, subject: string, text: string) {
  if (transport) {
    await transport.sendMail({ from: env.mailFrom, to, subject, text });
    return;
  }
  if (env.brevo.apiKey) {
    const match = env.mailFrom.match(/^(.*?)\s*<([^<>]+)>$/);
    const sender = match ? { name: match[1].trim(), email: match[2] } : { email: env.mailFrom };
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: { "api-key": env.brevo.apiKey, "content-type": "application/json", accept: "application/json" },
      body: JSON.stringify({ sender, to: [{ email: to }], subject, textContent: text }),
    });
    if (!response.ok) throw new Error(`Brevo email failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
    return;
  }
  if (env.isProd) throw new Error("SMTP is not configured");
  console.log(`\n[DEV MAIL] To: ${to}\nSubject: ${subject}\n${text}\n`);
}

/** Sends a Brevo transactional template. */
async function sendBrevoTemplate(to: string, templateId: number, params: Record<string, string | number>) {
  const match = env.mailFrom.match(/^(.*?)\s*<([^<>]+)>$/);
  const sender = match ? { name: match[1].trim(), email: match[2] } : { email: env.mailFrom };
  const response = await fetch("https://api.brevo.com/v3/smtp/email", {
    method: "POST",
    headers: { "api-key": env.brevo.apiKey, "content-type": "application/json", accept: "application/json" },
    body: JSON.stringify({ sender, to: [{ email: to }], templateId, params }),
  });
  if (!response.ok) throw new Error(`Brevo email failed (${response.status}): ${(await response.text()).slice(0, 300)}`);
}

const OTP_SUBJECTS: Record<OtpPurpose, string> = {
  VERIFY_EMAIL: "Verify your World Vista email",
  RESET_PASSWORD: "Reset your World Vista password",
  CHANGE_EMAIL: "Confirm your new World Vista email",
  CHANGE_WALLET: "Confirm your new withdrawal address",
  ADMIN_LOGIN: "World Vista admin sign-in code",
};

/**
 * Sends an OTP with its Brevo template when BREVO_API_KEY and the purpose's template ID are set.
 * Purposes without a template (e.g. admin login) fall back to a plain-text email.
 */
export async function sendOtpMail(to: string, purpose: OtpPurpose, code: string, expiryMinutes: number) {
  const templateId = env.brevo.templates[purpose];
  if (env.brevo.apiKey && templateId) {
    await sendBrevoTemplate(to, templateId, { OTP: code, code, expiry_minutes: expiryMinutes });
    return;
  }
  await sendMail(to, OTP_SUBJECTS[purpose], `Your World Vista verification code is ${code}.\nIt expires in ${expiryMinutes} minutes. Never share this code with anyone, including World Vista staff.`);
}

/** Sends a notice email with its Brevo template when configured, otherwise as plain text. */
export async function sendNoticeMail(to: string, kind: "WELCOME" | "PASSWORD_CHANGED", subject: string, text: string, params: Record<string, string | number> = {}) {
  const templateId = env.brevo.templates[kind];
  if (env.brevo.apiKey && templateId) {
    await sendBrevoTemplate(to, templateId, params);
    return;
  }
  await sendMail(to, subject, text);
}
