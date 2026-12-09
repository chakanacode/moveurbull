import { sendEmail, logEmailError, EmailNotConfiguredError } from "@/lib/email";
import { moverAccepted } from "@/lib/emails";
import { createClient } from "@supabase/supabase-js";
import { getStaffUser } from "@/lib/supabaseAdmin";

// Sent from MAIL_FROM via lib/email.js (the Resend client is created on
// first send, not at import time, which broke `next build` without
// RESEND_API_KEY). Content: lib/emails/moverAccepted.js.

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Fires after an admin accepts a mover's request for a job
// (app/admin/page.js's acceptMoverRequest, right after the job_assignments
// row is inserted) — looks the job and mover back up server-side so the
// client only has to pass ids, and sends the mover their confirmation.
// Best-effort: a failure here does not undo the assignment itself, which
// already happened before this route is called.
export async function POST(req) {
  // Operator only — otherwise anyone could trigger emails to customers.
  if (!(await getStaffUser(req))) {
    return Response.json({ success: false, error: "Operator sign-in required" }, { status: 401 });
  }
  try {
    const { jobId, moverId } = await req.json();
    if (!jobId || !moverId) {
      return Response.json({ success: false, error: "Missing jobId or moverId" }, { status: 400 });
    }

    const [{ data: job, error: jobError }, { data: mover, error: moverError }] = await Promise.all([
      supabase.from("jobs").select("*").eq("id", jobId).single(),
      supabase.from("movers").select("*").eq("user_id", moverId).single(),
    ]);

    if (jobError || !job) {
      console.error("JOB FETCH ERROR:", jobError);
      return Response.json({ success: false, error: "Job not found" }, { status: 404 });
    }
    if (moverError || !mover) {
      console.error("MOVER FETCH ERROR:", moverError);
      return Response.json({ success: false, error: "Mover not found" }, { status: 404 });
    }
    if (!mover.email) {
      return Response.json({ success: false, error: "Mover has no email on file" }, { status: 400 });
    }

    // Every job/mover value is escaped by the template before it reaches HTML.
    await sendEmail({
      to: mover.email,
      ...moverAccepted(job, mover),
      tags: [{ name: "category", value: "mover_accepted" }],
    });

    return Response.json({ success: true });
  } catch (err) {
    logEmailError("mover-accepted", err);
    // Missing email settings: say so plainly instead of a bare 500.
    if (err instanceof EmailNotConfiguredError) {
      return Response.json({ success: false, error: err.message }, { status: 500 });
    }
    return Response.json({ success: false }, { status: 500 });
  }
}
