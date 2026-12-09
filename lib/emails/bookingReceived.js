// Customer email sent right after a booking is saved (app/api/book).
//
// The request is NOT confirmed at this point: it stays pending until the
// operator approves it in /admin (which sends bookingApproved). Nothing here
// may read as a confirmation — dates and times are "requested".
//
// job: the saved booking — jobs columns (first_name, booking_ref, date,
// time, address, second_address, movers_needed, hours, quoted_price,
// customer_price_per_hour) plus photo_count (photos stored with it).
import {
  buttonHtml,
  detailsHtml,
  detailsText,
  esc,
  estimateNote,
  formatMoney,
  formatMoveDate,
  formatMoveTime,
  linkHtml,
  listHtml,
  oneLine,
  paragraphHtml,
  plural,
  renderHtml,
  renderText,
  siteUrl,
  subheadingHtml,
  totalHtml,
} from "./shared.js";

export function bookingReceived(job) {
  const firstName = oneLine(job.first_name) || "there";
  const ref = oneLine(job.booking_ref);
  const date = formatMoveDate(job.date);
  const time = formatMoveTime(job.time);
  const movers = Number(job.movers_needed) || 0;
  const hours = Number(job.hours) || 0;
  const price = formatMoney(job.quoted_price);
  const note = estimateNote(job.customer_price_per_hour);
  const photos = Number(job.photo_count) || 0;
  const editUrl = `${siteUrl()}/edit-move`;

  const rows = [
    { label: "Reference", value: ref },
    { label: "Requested date", value: date },
    { label: "Requested time", value: time },
    { label: "Pickup", value: job.address },
    { label: "Destination", value: job.second_address },
    { label: "Movers", value: movers ? plural(movers, "mover") : "" },
    { label: "Est. hours", value: hours ? plural(hours, "hour") : "" },
  ];

  const subject = ref ? `We got your move request — ${ref}` : "We got your move request";
  const heading = `Thanks, ${firstName} — we got your move request`;
  const intro = "Your request has been received and is now awaiting approval.";
  const notYet = "Your move isn't confirmed yet. We'll email you again as soon as it's approved.";
  const photoLine = photos ? `We received ${plural(photos, "photo")} of your move — thanks!` : "";
  const steps = [
    "We review your request.",
    "Once it's approved, you'll get a confirmation email and we'll start lining up your crew.",
  ];
  const changeLine = "Need to change something? While your request is pending, you can update your date, time or notes at";
  const changeHow = "(sign in with this email address).";

  const html = renderHtml({
    title: subject,
    preheader: `Requested for ${date}${time ? ` at ${time}` : ""}. Awaiting approval — not confirmed yet.`,
    badge: "Awaiting approval",
    heading,
    contentHtml: [
      paragraphHtml(`${esc(intro)} <strong>${esc(notYet)}</strong>`),
      detailsHtml(rows),
      price ? totalHtml({ label: "Estimated total", amount: price, note }) : "",
      photoLine ? paragraphHtml(esc(photoLine)) : "",
      subheadingHtml("What happens next"),
      listHtml(steps.map(esc), { ordered: true }),
      paragraphHtml(`${esc(changeLine)} ${linkHtml(editUrl.replace(/^https?:\/\//, ""), editUrl)} ${esc(changeHow)}`),
      buttonHtml("View or change my request", editUrl),
    ].join("\n"),
  });
  // How to reach MoveUrBull (phone, and "reply to this email" when
  // MAIL_REPLY_TO is set) is the shared contact footer on both versions.

  const text = renderText({
    heading,
    blocks: [
      `${intro} ${notYet}`,
      detailsText(rows),
      price ? `Estimated total: ${price}\n${note}` : "",
      photoLine,
      `What happens next:\n${steps.map((s, i) => `${i + 1}. ${s}`).join("\n")}`,
      `${changeLine} ${editUrl} ${changeHow}`,
    ],
  });

  return { subject, html, text };
}
