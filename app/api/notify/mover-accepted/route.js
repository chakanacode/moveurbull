import { sendEmail, EmailNotConfiguredError } from "@/lib/email";
import { createClient } from "@supabase/supabase-js";
import { getStaffUser } from "@/lib/supabaseAdmin";

// (The Resend client is created on first send — lib/email.js — not at
// import time, which broke `next build` without RESEND_API_KEY.)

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

    const address = job.address || job.pickup_address || "TBD";
    const date = job.date || job.move_date || "TBD";
    const time = job.time || job.move_time || "TBD";
    const hourlyPay = job.mover_pay_per_hour || 20;
    const hours = job.hours || 0;

    await sendEmail({
      from: "onboarding@resend.dev",
      to: mover.email,
      subject: "You're Confirmed for a MoveUrBull Job",
      html: `
        <h2>You're On The Job</h2>
        <p>Hey ${mover.first_name || "there"},</p>
        <p>You've been accepted for a move. Here are the details:</p>

        <p><strong>Address:</strong> ${address}</p>
        <p><strong>Date:</strong> ${date}</p>
        <p><strong>Time:</strong> ${time}</p>
        <p><strong>Estimated Pay:</strong> $${hourlyPay}/hr &times; ${hours} hrs = $${(hourlyPay * hours).toFixed(2)} + tips</p>

        <p>Log into your Moveboard for full details, directions, and to manage this job.</p>
      `,
    });

    return Response.json({ success: true });
  } catch (err) {
    // Missing RESEND_API_KEY: say so plainly instead of a bare 500.
    if (err instanceof EmailNotConfiguredError) {
      console.error("MOVER ACCEPTED EMAIL ERROR:", err.message);
      return Response.json({ success: false, error: err.message }, { status: 500 });
    }
    console.error("MOVER ACCEPTED EMAIL ERROR:", err);
    return Response.json({ success: false }, { status: 500 });
  }
}
