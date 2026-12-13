import nodemailer from "nodemailer";

export function isEmailConfigured() {
  return Boolean(
    process.env.MAIL_WEBHOOK_URL ||
      process.env.BREVO_API_KEY ||
      (process.env.MAIL_USER && process.env.MAIL_PASS)
  );
}

export async function sendEmail({ to, subject, html }) {
  const from =
    process.env.MAIL_FROM ||
    (process.env.MAIL_USER ? `"BloodDhaana" <${process.env.MAIL_USER}>` : "");

  if (process.env.MAIL_WEBHOOK_URL) {
    const res = await fetch(process.env.MAIL_WEBHOOK_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        to,
        subject,
        html,
        from,
        secret: process.env.MAIL_WEBHOOK_SECRET || ""
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Email webhook failed (${res.status}): ${text || "unknown error"}`);
    }
    const data = await res.json().catch(() => ({ ok: true }));
    if (data && data.ok === false) {
      throw new Error(data.error || "Email webhook returned failure");
    }
    return { delivered: true, provider: "webhook" };
  }

  if (process.env.BREVO_API_KEY) {
    const senderEmail = process.env.MAIL_USER;
    if (!senderEmail) {
      throw new Error("MAIL_USER environment variable is required with BREVO_API_KEY");
    }
    const res = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "api-key": process.env.BREVO_API_KEY
      },
      body: JSON.stringify({
        sender: { name: "BloodDhaana", email: senderEmail },
        to: [{ email: to }],
        subject,
        htmlContent: html
      }),
      signal: AbortSignal.timeout(15000)
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`Brevo email failed (${res.status}): ${text || "unknown error"}`);
    }
    return { delivered: true, provider: "brevo" };
  }

  if (!process.env.MAIL_USER || !process.env.MAIL_PASS) {
    throw new Error("Email provider is not configured (set MAIL_WEBHOOK_URL, BREVO_API_KEY, or MAIL_USER/MAIL_PASS)");
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user: process.env.MAIL_USER, pass: process.env.MAIL_PASS },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000
  });

  await transporter.sendMail({ from, to, subject, html });
  return { delivered: true, provider: "smtp" };
}
