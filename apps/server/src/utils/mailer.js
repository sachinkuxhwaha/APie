export async function sendVerificationEmail({ to, name, code }) {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  const port = Number(process.env.SMTP_PORT || 587);
  const from =
    process.env.SMTP_FROM || user || "APie Security <noreply@apie.dev>";

  if (host && user && pass) {
    try {
      const nodemailer = await import("nodemailer");
      const transporter = nodemailer.default.createTransport({
        host,
        port,
        secure: port === 465,
        auth: { user, pass },
      });

      await transporter.sendMail({
        from,
        to,
        subject: `${code} is your APie verification code`,
        html: `
          <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 460px; margin: 0 auto; padding: 24px; border: 1px solid #e2e8f0; border-radius: 16px;">
            <h2 style="margin: 0 0 8px; color: #0f172a; font-size: 18px;">Verify your APie account</h2>
            <p style="margin: 0 0 18px; color: #475569; font-size: 13px; line-height: 1.5;">
              Hi ${name}, enter this 6-digit verification code to activate your APie Cloud &amp; Team workspace:
            </p>
            <div style="background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 12px; padding: 14px; text-align: center; font-family: monospace; font-size: 26px; font-weight: 700; letter-spacing: 6px; color: #0284c7;">
              ${code}
            </div>
            <p style="margin: 16px 0 0; color: #64748b; font-size: 11px;">
              This code expires in 10 minutes. If you didn't request this, you can safely ignore this email.
            </p>
          </div>
        `,
      });

      return { sent: true, mode: "smtp" };
    } catch (err) {
      console.error("SMTP send error:", err.message);
      return { sent: false, mode: "smtp-error", error: err.message };
    }
  }

  // Local development fallback when SMTP credentials are not configured
  console.log(`\n[APie Email Verification] OTP for ${to}: ${code}\n`);
  return { sent: true, mode: "dev-console", devCode: code };
}
