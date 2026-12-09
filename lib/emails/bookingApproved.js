// Customer email sent when the operator approves a booking in /admin
// (app/api/notify/job-approved). Same wording and subject as before it moved
// onto the shared layout; dates and times are now written out in full.
//
// job: a jobs row, as read back by the route.
import {
  detailsHtml,
  detailsText,
  esc,
  jobWhereWhen,
  oneLine,
  paragraphHtml,
  plural,
  renderHtml,
  renderText,
} from "./shared.js";

export function bookingApproved(job) {
  const firstName = oneLine(job.first_name) || "there";
  const { address, date, time } = jobWhereWhen(job);
  const movers = Number(job.movers_needed) || 0;
  const hours = Number(job.hours) || 0;

  const rows = [
    { label: "Reference", value: job.booking_ref },
    { label: "Address", value: address || "TBD" },
    { label: "Date", value: date || "TBD" },
    { label: "Time", value: time || "TBD" },
    { label: "Movers", value: movers ? plural(movers, "mover") : "TBD" },
    { label: "Hours", value: hours ? plural(hours, "hour") : "TBD" },
  ];

  const subject = "Your MoveUrBull Move Has Been Approved";
  const heading = "Your move is approved";
  const greeting = `Hey ${firstName},`;
  const intro = "Good news — your move has been reviewed and approved. We're now lining up your crew.";
  const outro = "We'll be in touch as movers are assigned to your job.";

  const html = renderHtml({
    title: subject,
    preheader: `Approved for ${[date, time].filter(Boolean).join(" at ") || "your requested date"}. We're lining up your crew.`,
    badge: "Approved",
    heading,
    contentHtml: [
      paragraphHtml(esc(greeting)),
      paragraphHtml(esc(intro), { top: 8 }),
      detailsHtml(rows),
      paragraphHtml(esc(outro), { top: 18 }),
    ].join("\n"),
  });

  const text = renderText({
    heading,
    blocks: [`${greeting}\n${intro}`, detailsText(rows), outro],
  });

  return { subject, html, text };
}
