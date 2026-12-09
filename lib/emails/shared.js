// Shared building blocks for every MoveUrBull email: settings, escaping,
// readable formatting, and the branded layout.
//
// The look follows the site's /confirmation page (app/confirmation/
// confirmation.module.css): the logo on the brand cream, one white card
// with a soft gold border, forest text, gold accents and a forest
// "Estimated total" panel. Colors are the CSS variables in app/globals.css.
// Everything is inline-styled HTML tables, so it holds up in Gmail, Outlook
// and Apple Mail on phones and desktops, with no extra packages.
//
// SAFETY: every value that came from a customer, a mover or the database
// goes through esc() (directly or via the helpers below) before it's put
// into HTML. Helpers that take "html" arguments expect already-safe HTML.
// Plain-text versions need no escaping.
//
// Imports between these files use explicit ".js" extensions so templates
// also load in plain Node (preview/test scripts), not only through Next.
import { CUSTOMER_RATE, MIN_BILLED_MINUTES, BILLING_INCREMENT_MINUTES } from "../pricing.js";

export const BRAND = {
  forest: "#104b3d",
  forestDark: "#0b3d32",
  gold: "#d5aa4c",
  goldBorder: "#ead5a6", // rgba(213,170,76,0.45) over white, as a solid color
  cream: "#f6f3e9",
  text: "#163b32",
  muted: "#5a6e66",
  hairline: "#e8ecea", // rgba(22,59,50,0.08) over white
  onForest: "#c8d1c7", // rgba(246,243,233,0.8) over forest
};

const FONT = "Inter, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

export const CONTACT_PHONE = "(813) 608-0788";
export const CONTACT_PHONE_HREF = "tel:+18136080788";

// ---- Settings -------------------------------------------------------------

const DEFAULT_SITE_URL = "https://www.moveurbull.com";

// Base URL for links and the logo in emails. SITE_URL overrides it (e.g.
// http://localhost:3000 to click through to a local dev server). It is never
// taken from the incoming request, so a forged Host header can't put someone
// else's link into an email.
export function siteUrl() {
  return (process.env.SITE_URL || DEFAULT_SITE_URL).trim().replace(/\/+$/, "");
}

function siteHost() {
  try {
    return new URL(siteUrl()).host;
  } catch {
    return siteUrl();
  }
}

// ADMIN_NOTIFY_EMAIL: where operator alerts go. One address, or several
// separated by commas. Empty when it isn't set.
export function adminRecipients() {
  return (process.env.ADMIN_NOTIFY_EMAIL || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// ---- Escaping and plain-text cleanup --------------------------------------

const ESCAPES = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" };

// Makes any value safe to put inside HTML text or a quoted attribute.
export function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (c) => ESCAPES[c]);
}

// esc(), keeping the writer's line breaks (customer notes).
export function escLines(value) {
  return esc(String(value ?? "").trim()).replace(/\r\n|\r|\n/g, "<br>");
}

// One line of plain text: collapses newlines/tabs someone typed into a name
// or address. Used for subject lines and single-line fields.
export function oneLine(value) {
  return String(value ?? "").replace(/\s+/g, " ").trim();
}

// ---- Readable formatting --------------------------------------------------

// "2026-12-12" -> "Saturday, December 12, 2026" (short: "Sat, Dec 12").
// Read as a calendar date, so time zones can never shift it a day.
// Anything that isn't a real YYYY-MM-DD date is shown as given.
export function formatMoveDate(value, { short = false } = {}) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(oneLine(value));
  if (!m) return oneLine(value);
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const date = new Date(Date.UTC(y, mo - 1, d));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== mo - 1 || date.getUTCDate() !== d) return oneLine(value);
  return date.toLocaleDateString(
    "en-US",
    short
      ? { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" }
      : { weekday: "long", month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }
  );
}

// "09:00:00" / "09:00" / "14:30" -> "9:00 AM" / "2:30 PM". Anything else
// is shown as given.
export function formatMoveTime(value) {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(oneLine(value));
  if (!m) return oneLine(value);
  const h = Number(m[1]);
  if (h > 23 || Number(m[2]) > 59) return oneLine(value);
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? "AM" : "PM"}`;
}

// Dollars (as stored in jobs.quoted_price) -> "$1,100.00". "" if none.
export function formatMoney(dollars) {
  if (dollars === null || dollars === undefined || dollars === "") return "";
  const n = Number(dollars);
  return Number.isFinite(n) ? n.toLocaleString("en-US", { style: "currency", currency: "USD" }) : "";
}

// plural(2, "mover") -> "2 movers"; plural(1, "hour") -> "1 hour".
export function plural(n, one, many = `${one}s`) {
  return `${n} ${Number(n) === 1 ? one : many}`;
}

// The estimate disclaimer — the same terms as the booking form and
// lib/pricing.js.
export function estimateNote(ratePerHour) {
  const rate = Number(ratePerHour) || CUSTOMER_RATE;
  return (
    `Estimate only — the final charge is based on actual time worked ` +
    `($${rate}/mover/hr, ${MIN_BILLED_MINUTES / 60}-hour minimum, billed in ` +
    `${BILLING_INCREMENT_MINUTES}-minute increments, travel included).`
  );
}

// ---- Link targets (escape them with esc() when used in an attribute) -----

// "(813) 555-0123" -> "tel:+18135550123"; null if it isn't a US number.
export function phoneHref(phone) {
  const digits = String(phone ?? "").replace(/\D/g, "");
  if (digits.length === 10) return `tel:+1${digits}`;
  if (digits.length === 11 && digits.startsWith("1")) return `tel:+${digits}`;
  return null;
}

export function mailtoHref(email) {
  const e = oneLine(email);
  return e ? `mailto:${encodeURIComponent(e).replace(/%40/g, "@")}` : null;
}

export function mapsHref(address) {
  const a = oneLine(address);
  return a ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(a)}` : null;
}

// ---- HTML pieces (inline styles; output is safe HTML) ---------------------

const hasValue = (v) => v !== null && v !== undefined && String(v).trim() !== "";

// A paragraph. `html` must already be safe HTML (build it with esc()).
export function paragraphHtml(html, { muted = false, size = 15.5, top = 14 } = {}) {
  return `<p style="margin:${top}px 0 0;font-family:${FONT};font-size:${size}px;line-height:1.6;color:${muted ? BRAND.muted : BRAND.text};">${html}</p>`;
}

// A link in body text. `label` is plain text.
export function linkHtml(label, href) {
  return `<a href="${esc(href)}" style="color:${BRAND.forest};font-weight:700;text-decoration:underline;">${esc(label)}</a>`;
}

// Small uppercase section label, like /confirmation's field labels.
export function subheadingHtml(text) {
  return `<p style="margin:26px 0 0;font-family:${FONT};font-size:12px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:${BRAND.forest};">${esc(text)}</p>`;
}

// A list. `items` must already be safe HTML.
export function listHtml(items, { ordered = false } = {}) {
  const tag = ordered ? "ol" : "ul";
  const lis = items
    .map((i) => `<li style="margin:0 0 6px;padding-left:2px;">${i}</li>`)
    .join("");
  return `<${tag} style="margin:10px 0 0;padding:0 0 0 22px;font-family:${FONT};font-size:15px;line-height:1.6;color:${BRAND.text};">${lis}</${tag}>`;
}

// A label/value list like /confirmation's booking details.
// rows: { label, value, href?, lines? } — `value` is plain text (escaped
// here), `href` turns it into a link, `lines` keeps line breaks (notes).
// Rows without a value are left out. On phones the label sits above the
// value (see the media query in renderLayout).
export function detailsHtml(rows) {
  const cells = rows
    .filter((r) => r && hasValue(r.value))
    .map((r, i) => {
      const value = r.lines ? escLines(r.value) : esc(oneLine(r.value));
      const inner = r.href
        ? `<a href="${esc(r.href)}" style="color:${BRAND.forest};text-decoration:underline;">${value}</a>`
        : value;
      const border = i === 0 ? "" : `border-top:1px solid ${BRAND.hairline};`;
      return (
        `<tr>` +
        `<td class="mub-label" valign="top" style="${border}padding:11px 12px 11px 0;width:120px;font-family:${FONT};font-size:11.5px;font-weight:800;line-height:1.6;letter-spacing:0.08em;text-transform:uppercase;color:${BRAND.muted};">${esc(r.label)}</td>` +
        `<td class="mub-value" valign="top" style="${border}padding:10px 0;font-family:${FONT};font-size:15px;font-weight:700;line-height:1.5;color:${BRAND.text};word-break:break-word;overflow-wrap:anywhere;">${inner}</td>` +
        `</tr>`
      );
    })
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px;border-collapse:collapse;">${cells}</table>`;
}

// Plain-text version of detailsHtml().
export function detailsText(rows) {
  return rows
    .filter((r) => r && hasValue(r.value))
    .map((r) => {
      const value = r.lines
        ? String(r.value).trim().replace(/\r\n|\r/g, "\n").split("\n").join("\n    ")
        : oneLine(r.value);
      return `${r.label}: ${value}`;
    })
    .join("\n");
}

// The forest "Estimated total" panel from /confirmation. Plain-text args.
export function totalHtml({ label, amount, note }) {
  return (
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin-top:16px;">` +
    `<tr><td style="background:${BRAND.forest};border-radius:12px;padding:14px 16px;font-family:${FONT};">` +
    `<p style="margin:0;font-size:11px;font-weight:800;letter-spacing:0.16em;text-transform:uppercase;color:${BRAND.gold};">${esc(label)}</p>` +
    `<p style="margin:2px 0 0;font-size:30px;font-weight:800;line-height:1.15;color:#ffffff;">${esc(amount)}</p>` +
    (note ? `<p style="margin:6px 0 0;font-size:12.5px;line-height:1.5;color:${BRAND.onForest};">${esc(note)}</p>` : "") +
    `</td></tr></table>`
  );
}

// The gold call-to-action button from /confirmation. Plain-text label.
export function buttonHtml(label, href) {
  return (
    `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px;">` +
    `<tr><td style="border-radius:12px;background:${BRAND.gold};">` +
    `<a href="${esc(href)}" style="display:inline-block;padding:13px 24px;border-radius:12px;font-family:${FONT};font-size:15px;font-weight:800;line-height:1.2;color:${BRAND.forestDark};text-decoration:none;">${esc(label)}</a>` +
    `</td></tr></table>`
  );
}

function badgeHtml(text) {
  return `<p style="margin:0 0 12px;"><span style="display:inline-block;padding:4px 11px;border-radius:999px;background:${BRAND.cream};border:1px solid ${BRAND.goldBorder};font-family:${FONT};font-size:11px;font-weight:800;letter-spacing:0.12em;text-transform:uppercase;color:${BRAND.forest};">${esc(text)}</span></p>`;
}

// ---- Footers ----------------------------------------------------------------

// Default footer for customers and movers. Only offers "reply to this
// email" when replies actually go somewhere (MAIL_REPLY_TO is set).
export function contactFooter() {
  const canReply = Boolean(process.env.MAIL_REPLY_TO);
  return {
    html:
      `Questions? Call <a href="${CONTACT_PHONE_HREF}" style="color:${BRAND.forest};font-weight:700;">${CONTACT_PHONE}</a>` +
      `${canReply ? " or reply to this email" : ""}.<br>` +
      `<a href="${esc(siteUrl())}/" style="color:${BRAND.muted};">${esc(siteHost())}</a>`,
    text: `Questions? Call ${CONTACT_PHONE}${canReply ? " or reply to this email" : ""}.\n${siteUrl()}/`,
  };
}

// ---- Whole documents --------------------------------------------------------

// The full HTML email. `contentHtml` must be safe HTML built with the
// helpers above; title/preheader/badge/heading are plain text.
// `footer` is { html, text } (default: contactFooter()).
export function renderHtml({ title, preheader = "", badge = "", heading, contentHtml, footer = contactFooter() }) {
  const site = esc(siteUrl());
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="x-apple-disable-message-reformatting">
<meta name="color-scheme" content="light">
<meta name="supported-color-schemes" content="light">
<title>${esc(title)}</title>
<style>
  body { margin: 0; padding: 0; -webkit-text-size-adjust: 100%; }
  @media only screen and (max-width: 600px) {
    .mub-outer { padding: 20px 10px !important; }
    .mub-card { padding: 26px 18px !important; }
    .mub-heading { font-size: 23px !important; }
    .mub-label { display: block !important; width: auto !important; padding: 11px 0 0 !important; }
    .mub-value { display: block !important; width: auto !important; padding: 2px 0 11px !important; border-top: 0 !important; }
  }
</style>
</head>
<body style="margin:0;padding:0;background:${BRAND.cream};">
<div style="display:none;max-height:0;max-width:0;overflow:hidden;opacity:0;mso-hide:all;font-size:1px;line-height:1px;color:${BRAND.cream};">${esc(preheader)}${"&nbsp;&zwnj;".repeat(40)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:${BRAND.cream};">
<tr><td align="center" class="mub-outer" style="padding:32px 16px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px;">
<tr><td align="center" style="padding:0 0 16px;">
<a href="${site}/" style="text-decoration:none;"><img src="${site}/logo.png" width="104" height="104" alt="MoveUrBull" style="display:block;width:104px;height:104px;border:0;outline:none;text-decoration:none;font-family:${FONT};font-size:22px;font-weight:800;color:${BRAND.forest};"></a>
</td></tr>
<tr><td class="mub-card" style="background:#ffffff;border:1px solid ${BRAND.goldBorder};border-radius:16px;padding:32px 28px;font-family:${FONT};color:${BRAND.text};">
${badge ? badgeHtml(badge) : ""}<h1 class="mub-heading" style="margin:0;font-family:${FONT};font-size:26px;line-height:1.25;font-weight:800;color:${BRAND.forest};">${esc(heading)}</h1>
${contentHtml}
</td></tr>
<tr><td align="center" style="padding:20px 12px 0;font-family:${FONT};font-size:12.5px;line-height:1.7;color:${BRAND.muted};">
${footer.html}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

// The plain-text alternative: heading, then each block separated by a
// blank line, then the footer.
export function renderText({ heading, blocks, footer = contactFooter() }) {
  return [heading, ...blocks.filter(hasValue), `—\nMoveUrBull\n${footer.text}`].join("\n\n") + "\n";
}

// A job's where/when, with the legacy column fallbacks the notify routes
// have always used (pickup_address / move_date / move_time).
export function jobWhereWhen(job) {
  return {
    address: oneLine(job.address || job.pickup_address),
    date: formatMoveDate(job.date || job.move_date),
    time: formatMoveTime(job.time || job.move_time),
  };
}
