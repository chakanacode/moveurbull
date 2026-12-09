// Operator alert for each new booking (app/api/book), sent to
// ADMIN_NOTIFY_EMAIL with reply-to set to the customer, so hitting Reply
// writes straight to them.
//
// job: the saved booking — jobs columns (booking_ref, first_name,
// last_name, email, phone, date, time, address, second_address,
// movers_needed, hours, quoted_price, notes) plus photo_count.
import {
  buttonHtml,
  detailsHtml,
  detailsText,
  esc,
  formatMoney,
  formatMoveDate,
  formatMoveTime,
  mailtoHref,
  mapsHref,
  oneLine,
  paragraphHtml,
  phoneHref,
  plural,
  renderHtml,
  renderText,
  siteUrl,
  BRAND,
} from "./shared.js";

export function adminNewBooking(job) {
  const ref = oneLine(job.booking_ref);
  const name = oneLine(`${job.first_name ?? ""} ${job.last_name ?? ""}`) || "A customer";
  const date = formatMoveDate(job.date);
  const shortDate = formatMoveDate(job.date, { short: true });
  const time = formatMoveTime(job.time);
  const movers = Number(job.movers_needed) || 0;
  const hours = Number(job.hours) || 0;
  const photos = Number(job.photo_count) || 0;
  const notes = String(job.notes ?? "").trim();
  const adminUrl = `${siteUrl()}/admin`;

  const rows = [
    { label: "Reference", value: ref || "Not assigned" },
    { label: "Customer", value: name },
    { label: "Email", value: job.email, href: mailtoHref(job.email) },
    { label: "Phone", value: job.phone, href: phoneHref(job.phone) },
    { label: "Date", value: date },
    { label: "Time", value: time },
    { label: "Pickup", value: job.address, href: mapsHref(job.address) },
    {
      label: "Destination",
      value: oneLine(job.second_address) || "Not provided",
      href: mapsHref(job.second_address),
    },
    { label: "Movers", value: movers ? plural(movers, "mover") : "" },
    { label: "Est. hours", value: hours ? plural(hours, "hour") : "" },
    { label: "Estimate", value: formatMoney(job.quoted_price) },
    { label: "Photos", value: photos ? `${plural(photos, "photo")} — view them in the admin dashboard` : "None" },
    { label: "Notes", value: notes || "None", lines: true },
  ];

  const when = [shortDate, time].filter(Boolean).join(", ");
  const subject = `New booking${ref ? ` ${ref}` : ""}: ${name}${when ? ` — ${when}` : ""}`;
  const heading = "New move request";
  const intro = `${name} just requested a move. It's pending until you approve it in the admin dashboard.`;
  const footer = {
    html: `Sent to MoveUrBull operators for every new booking.<br><span style="color:${BRAND.muted};">Replying to this email goes to the customer.</span>`,
    text: "Sent to MoveUrBull operators for every new booking.\nReplying to this email goes to the customer.",
  };

  const html = renderHtml({
    title: subject,
    preheader: `${name} · ${[date, time].filter(Boolean).join(" at ")} · ${movers ? plural(movers, "mover") : ""}`,
    badge: "Awaiting your approval",
    heading,
    contentHtml: [
      paragraphHtml(esc(intro)),
      detailsHtml(rows),
      buttonHtml("Open admin dashboard", adminUrl),
    ].join("\n"),
    footer,
  });

  const text = renderText({
    heading,
    blocks: [intro, detailsText(rows), `Admin dashboard: ${adminUrl}`],
    footer,
  });

  return { subject, html, text };
}
