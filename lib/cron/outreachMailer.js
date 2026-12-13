import nodemailer from "nodemailer";
import { render } from "@react-email/render";
import { OutreachEmail } from "../../emails/outreach.jsx";

export const OUTREACH_GMAIL_ACCOUNT = "hellogodwit@gmail.com";

function getRequiredSetting(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is not configured.`);
  return value;
}

export async function sendOutreachEmail({ to, subject, text, html, ctaUrl, ctaText, unsubscribeUrl }) {
  const password = getRequiredSetting("OUTREACH_SMTP_PASSWORD");
  const transporter = nodemailer.createTransport({
    host: "smtp.gmail.com",
    port: 587,
    secure: false,
    auth: { user: OUTREACH_GMAIL_ACCOUNT, pass: password }
  });

  const htmlBody = html ?? (await render(OutreachEmail({ subject, preview: text.slice(0, 100), body: text, ctaUrl, ctaText, unsubscribeUrl })));

  const result = await transporter.sendMail({ from: OUTREACH_GMAIL_ACCOUNT, to, subject, text, html: htmlBody });
  return { providerMessageId: result.messageId || null };
}
