import { sendEmail, EmailNotConfiguredError } from "@/lib/email";
import { createClient } from "@supabase/supabase-js";
import { getStaffUser } from "@/lib/supabaseAdmin";

// (The Resend client is created on first send — lib/email.js — not at
// import time, which broke `next build` without RESEND_API_KEY.)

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

    const address = job.address || job.pickup_address || "TBD";
    const date = job.date || job.move_date || "TBD";
    const time = job.time || job.move_time || "TBD";

    await sendEmail({
      from: "onboarding@resend.dev",
      to: job.email,
      subject: "Your MoveUrBull Move Has Been Approved",
      html: `
        <h2>Your Move Is Approved</h2>
        <p>Hey ${job.first_name || "there"},</p>
        <p>Good news — your move has been reviewed and approved. We're now lining up your crew.</p>

        <p><strong>Address:</strong> ${address}</p>
        <p><strong>Date:</strong> ${date}</p>
        <p><strong>Time:</strong> ${time}</p>
        <p><strong>Movers:</strong> ${job.movers_needed || "TBD"}</p>
        <p><strong>Hours:</strong> ${job.hours || "TBD"}</p>

        <p>We'll be in touch as movers are assigned to your job.</p>
      `,
    });

    return Response.json({ success: true });
  } catch (err) {
    // Missing RESEND_API_KEY: say so plainly instead of a bare 500.
    if (err instanceof EmailNotConfiguredError) {
      console.error("JOB APPROVED EMAIL ERROR:", err.message);
      return Response.json({ success: false, error: err.message }, { status: 500 });
    }
    console.error("JOB APPROVED EMAIL ERROR:", err);
    return Response.json({ success: false }, { status: 500 });
  }
}
