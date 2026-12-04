// Server-only email helper (Resend).
//
// The Resend client is created lazily, on the first send, never when a
// route module is imported: `next build` imports every route to collect
// page data, and `new Resend()` throws when RESEND_API_KEY isn't set there,
// which failed the whole production build. Routes call sendEmail() inside
// their request handlers instead of holding a module-level client.
import { Resend } from "resend";

// Thrown when RESEND_API_KEY isn't configured, so callers can tell "email
// isn't set up" apart from a delivery failure and say so clearly.
export class EmailNotConfiguredError extends Error {
  constructor() {
    super("Email is not configured: RESEND_API_KEY is not set on the server.");
    this.name = "EmailNotConfiguredError";
  }
}

let client = null;

function getResend() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new EmailNotConfiguredError();
  if (!client) client = new Resend(apiKey);
  return client;
}

// Sends one email through Resend. Throws EmailNotConfiguredError when the
// key is missing, and an Error when Resend rejects the message (the SDK
// reports those as { error } rather than throwing, so they'd otherwise
// pass silently).
export async function sendEmail(message) {
  const { data, error } = await getResend().emails.send(message);
  if (error) {
    throw new Error(`Resend rejected the email: ${error.message || error.name || "unknown error"}`);
  }
  return data;
}
