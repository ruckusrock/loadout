import "server-only";
import nodemailer from "nodemailer";

// Sends password-reset codes from a Gmail account (an app password, not the real password).
// Set GMAIL_USER and GMAIL_APP_PASSWORD on Vercel. Without them, reset by email is off and
// people use their recovery code instead (locally the code is printed to the server log).

const user = process.env.GMAIL_USER;
const pass = process.env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
export const mailReady = Boolean(user && pass);

let transport: ReturnType<typeof nodemailer.createTransport> | null = null;

export async function sendResetCode(to: string, username: string, code: string) {
  if (!mailReady) {
    if (process.env.NODE_ENV !== "production") console.log(`[dev] reset code for @${username} (${to}): ${code}`);
    return false;
  }
  transport ??= nodemailer.createTransport({ service: "gmail", auth: { user, pass } });
  await transport.sendMail({
    from: `Loadout <${user}>`,
    to,
    subject: `${code} is your Loadout reset code`,
    text: `Hi @${username},\n\nYour Loadout password reset code is ${code}. It works for 15 minutes.\n\nIf you didn't ask for this, ignore this email: your password hasn't changed.`,
    html: `<div style="font-family:system-ui,sans-serif;max-width:420px"><p>Hi <b>@${username}</b>,</p><p>Your Loadout password reset code is</p><p style="font-size:32px;font-weight:900;letter-spacing:6px;color:#e4137b">${code}</p><p>It works for 15 minutes. If you didn't ask for this, ignore this email: your password hasn't changed.</p></div>`,
  });
  return true;
}
