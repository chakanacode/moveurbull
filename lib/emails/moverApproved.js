// Applicant email sent when the operator approves a "Become a Bull"
// application in /admin (app/api/admin/mover-applications).
//
// mover: a movers row, as read back by the route.
import { buttonHtml, esc, oneLine, paragraphHtml, renderHtml, renderText, siteUrl } from "./shared.js";

export function moverApproved(mover) {
  const firstName = oneLine(mover.first_name) || "there";
  const dashboardUrl = `${siteUrl()}/mover`;

  const subject = "You're Approved to Move with MoveUrBull";
  const heading = "You're approved!";
  const greeting = `Hey ${firstName},`;
  const intro = "Welcome to MoveUrBull! Our team reviewed your application and you're approved.";
  const outro = "Your mover dashboard is unlocked. Log in with the email and password you signed up with to get started.";

  const html = renderHtml({
    title: subject,
    preheader: "Your mover dashboard is unlocked. Log in to get started.",
    badge: "Application approved",
    heading,
    contentHtml: [
      paragraphHtml(esc(greeting)),
      paragraphHtml(esc(intro), { top: 8 }),
      paragraphHtml(esc(outro)),
      buttonHtml("Log in to my dashboard", dashboardUrl),
    ].join("\n"),
  });

  const text = renderText({
    heading,
    blocks: [`${greeting}\n${intro}`, `${outro}\n${dashboardUrl}`],
  });

  return { subject, html, text };
}
