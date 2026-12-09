import { sendEmail, logEmailError, EmailNotConfiguredError } from "@/lib/email";
import { bookingApproved } from "@/lib/emails";
import { createClient } from "@supabase/supabase-js";
import { getStaffUser } from "@/lib/supabaseAdmin";

// Sent from MAIL_FROM via lib/email.js (the Resend client is created on
// first send, not at import time, which broke `next build` without
// RESEND_API_KEY). Content: lib/emails/bookingApproved.js.

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

// Fires after an admin approves a booking (app/admin/page.js's approveJob) —
// looks the job back up server-side (service role) so the client never has
// to pass email content, only the job id, and sends the client their
// approval confirmation. Best-effort: a failure here does not undo the
// approval itself, which already happened before this route is called.
export async function POST(req) {
  // Operator only — otherwise anyone could trigger emails to customers.
  if (!(await getStaffUser(req))) {
    return Response.json({ success: false, error: "Operator sign-in required" }, { status: 401 });
  }
  try {
    const { jobId } = await req.json();
    if (!jobId) return Response.json({ success: false, error: "Missing jobId" }, { status: 400 });

    const { data: job, error } = await supabase
      .from("jobs")
      .select("*")
      .eq("id", jobId)
      .single();

    if (error || !job) {
      console.error("JOB FETCH ERROR:", error);
      return Response.json({ success: false, error: "Job not found" }, { status: 404 });
    }

    if (!job.email) {
      return Response.json({ success: false, error: "Job has no client email on file" }, { status: 400 });
    }

    // Every job value is escaped by the template before it reaches HTML.
    await sendEmail({
      to: job.email,
      ...bookingApproved(job),
      tags: [{ name: "category", value: "booking_approved" }],
    });

    return Response.json({ success: true });
  } catch (err) {
    logEmailError("job-approved", err);
    // Missing email settings: say so plainly instead of a bare 500.
    if (err instanceof EmailNotConfiguredError) {
      return Response.json({ success: false, error: err.message }, { status: 500 });
    }
    return Response.json({ success: false }, { status: 500 });
  }
}
