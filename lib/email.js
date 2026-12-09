// Server-only email helper (Resend). Import ONLY from server code (route
// handlers under app/api) — never from a client component. RESEND_API_KEY
// has no NEXT_PUBLIC_ prefix, so Next.js never inlines it into a browser
// bundle; keep it that way.
//
// The Resend client is created lazily, on the first send, never when a
// route module is imported: `next build` imports every route to collect
// page data, and `new Resend()` throws when RESEND_API_KEY isn't set there,
// which failed the whole production build. Routes call sendEmail() inside
// their request handlers instead of holding a module-level client.
//
// Settings (see README.md → "Email (Resend)"):
//   RESEND_API_KEY  required — server-side only
//   MAIL_FROM       required — default sender, on the verified domain
//   MAIL_REPLY_TO   optional — default reply-to address
import { Resend } from "resend";

// Thrown when a required email setting isn't configured, so callers can tell
// "email isn't set up" apart from a delivery failure and say so clearly.
// `missing` names the variable, never its value.
export class EmailNotConfiguredError extends Error {
  constructor(missing = "RESEND_API_KEY") {
    super(`Email is not configured: ${missing} is not set on the server.`);
    this.name = "EmailNotConfiguredError";
    this.missing = missing;
  }
}

// Thrown when Resend refuses or can't accept a message. Carries Resend's
// error code (e.g. "validation_error", "rate_limit_exceeded",
// "invalid_idempotent_request") and HTTP status: never the API key, the
// recipients or the message body.
export class EmailSendError extends Error {
  constructor(error) {
    super(`Resend rejected the email: ${error?.message || error?.name || "unknown error"}`);
    this.name = "EmailSendError";
    this.code = error?.name || null;
    this.statusCode = error?.statusCode ?? null;
  }
}

let client = null;

function getResend() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) throw new EmailNotConfiguredError("RESEND_API_KEY");
  if (!client) client = new Resend(apiKey);
  return client;
}

// Sends one email through Resend.
//
// message: Resend's email fields — to, subject, html, text, tags, ...
//   from     defaults to MAIL_FROM.
//   replyTo  defaults to MAIL_REPLY_TO. Pass an address (or array) to
//            override it for this email — e.g. the customer's address on the
//            admin alert, so replying reaches them — or null for none.
// options: Resend request options, passed through as-is — notably
//   { idempotencyKey }: Resend sends a given key at most once (for 24h), so
//   a retried send can't deliver the same email twice.
//
// Throws EmailNotConfiguredError when RESEND_API_KEY or MAIL_FROM is
// missing, and EmailSendError when Resend rejects the message (the SDK
// reports those as { error } rather than throwing, so they'd otherwise pass
// silently). Callers decide whether that's fatal; for bookings it never is.
export async function sendEmail(message, options = {}) {
  const resend = getResend();

  const from = message.from || process.env.MAIL_FROM;
  if (!from) throw new EmailNotConfiguredError("MAIL_FROM");

  const replyTo = message.replyTo !== undefined ? message.replyTo : process.env.MAIL_REPLY_TO || null;
  const payload = { ...message, from };
  if (replyTo) payload.replyTo = replyTo;
  else delete payload.replyTo;

  const { data, error } = await resend.emails.send(payload, options);
  if (error) throw new EmailSendError(error);
  return data;
}

// One-line, credential-free log of a failed send. `label` says which email
// it was (e.g. "booking-received MUB-ABC123"). Logs the failure's kind and
// Resend's error code — never the API key, the message body or recipients.
export function logEmailError(label, err) {
  if (err instanceof EmailNotConfiguredError) {
    console.error(`EMAIL NOT SENT (${label}): ${err.message}`);
  } else if (err instanceof EmailSendError) {
    const code = [err.code, err.statusCode].filter(Boolean).join(" ");
    console.error(`EMAIL FAILED (${label})${code ? ` [${code}]` : ""}: ${err.message}`);
  } else {
    console.error(`EMAIL FAILED (${label}): ${err?.message || err}`);
  }
}
