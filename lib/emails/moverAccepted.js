// Mover email sent when the operator accepts a mover's request for a job in
// /admin (app/api/notify/mover-accepted). Same wording, subject and pay
// estimate as before it moved onto the shared layout.
//
// job: a jobs row; mover: a movers row — both as read back by the route.
import {
  buttonHtml,
  detailsHtml,
  detailsText,
  esc,
  jobWhereWhen,
  oneLine,
  paragraphHtml,
  renderHtml,
  renderText,
  siteUrl,
} from "./shared.js";

export function moverAccepted(job, mover) {
  const firstName = oneLine(mover.first_name) || "there";
  const { address, date, time } = jobWhereWhen(job);
  const hourlyPay = job.mover_pay_per_hour || 20;
  const hours = job.hours || 0;
  const pay = `$${hourlyPay}/hr × ${hours} hrs = $${(hourlyPay * hours).toFixed(2)} + tips`;
  const moveboardUrl = `${siteUrl()}/mover`;

  const rows = [
    { label: "Address", value: address || "TBD" },
    { label: "Date", value: date || "TBD" },
    { label: "Time", value: time || "TBD" },
    { label: "Estimated pay", value: pay },
  ];

  const subject = "You're Confirmed for a MoveUrBull Job";
  const heading = "You're on the job";
  const greeting = `Hey ${firstName},`;
  const intro = "You've been accepted for a move. Here are the details:";
  const outro = "Log into your Moveboard for full details, directions, and to manage this job.";

  const html = renderHtml({
    title: subject,
    preheader: `You're confirmed for ${[date, time].filter(Boolean).join(" at ") || "a move"}.`,
    badge: "Job confirmed",
    heading,
    contentHtml: [
      paragraphHtml(esc(greeting)),
      paragraphHtml(esc(intro), { top: 8 }),
      detailsHtml(rows),
      paragraphHtml(esc(outro), { top: 18 }),
      buttonHtml("Open my Moveboard", moveboardUrl),
    ].join("\n"),
  });

  const text = renderText({
    heading,
    blocks: [`${greeting}\n${intro}`, detailsText(rows), `${outro}\n${moveboardUrl}`],
  });

  return { subject, html, text };
}
