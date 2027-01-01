import { supabaseAdmin, isAdminRequest, getStaffUser } from "@/lib/supabaseAdmin";
import { sendEmail, logEmailError } from "@/lib/email";
import { moverApproved } from "@/lib/emails";

// Approve or reject a mover application from /admin's Applications tab.
// Operator only: signed-in staff (Authorization: Bearer <token>), or the
// legacy ADMIN_REVIEW_KEY header.
//
// Approving also emails the applicant. That's best-effort: the approval
// stands if the email fails, and `emailSent: false` tells /admin to say so.
export async function POST(req) {
  if (!(await getStaffUser(req)) && !isAdminRequest(req)) {
    return Response.json({ error: "Operator sign-in required." }, { status: 401 });
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }
  const { userId, decision } = body || {};
  const note = typeof body?.note === "string" ? body.note.trim().slice(0, 500) : "";
  if (!userId || !["approved", "rejected", "pending"].includes(decision)) {
    return Response.json({ error: "Missing userId or invalid decision." }, { status: 400 });
  }

  const { data: mover, error: fetchError } = await supabaseAdmin
    .from("movers")
    .select("user_id, first_name, email, application_status, reviewed_at")
    .eq("user_id", userId)
    .maybeSingle();
  if (fetchError) {
    console.error("APPLICATION FETCH ERROR:", fetchError);
    return Response.json({ error: "Couldn't update the application." }, { status: 500 });
  }
  if (!mover) return Response.json({ error: "Mover not found." }, { status: 404 });
  // Nothing to change, and the applicant was already emailed.
  if (decision === "approved" && mover.application_status === "approved") {
    return Response.json({ ok: true, alreadyApproved: true });
  }

  const { data, error } = await supabaseAdmin
    .from("movers")
    .update({
      application_status: decision,
      reviewed_at: decision === "pending" ? null : new Date().toISOString(),
      review_note: note || null,
    })
    .eq("user_id", userId)
    .select("user_id")
    .maybeSingle();
  if (error) {
    console.error("APPLICATION REVIEW ERROR:", error);
    return Response.json({ error: "Couldn't update the application." }, { status: 500 });
  }
  if (!data) return Response.json({ error: "Mover not found." }, { status: 404 });

  if (decision !== "approved") return Response.json({ ok: true });

  let emailSent = false;
  try {
    if (!mover.email) throw new Error("mover has no email on file");
    // Two simultaneous clicks read the same previous reviewed_at, so they
    // share a key and Resend delivers only one email.
    await sendEmail(
      {
        to: mover.email,
        ...moverApproved(mover),
        tags: [{ name: "category", value: "mover_approved" }],
      },
      { idempotencyKey: `mover-approved/${userId}/${mover.reviewed_at || "first"}` }
    );
    emailSent = true;
  } catch (err) {
    logEmailError("mover-approved", err);
  }
  return Response.json({ ok: true, emailSent });
}
