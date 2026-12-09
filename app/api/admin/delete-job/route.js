import { supabaseAdmin, getStaffUser } from "@/lib/supabaseAdmin";
import { PHOTO_BUCKET } from "@/lib/movePhotos";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Operator only: permanently deletes one job and everything that hangs off
// it: activity log, crew assignments, mover requests, then the job itself,
// then its customer photos. Runs server-side because the photos sit in a
// private bucket only the service role can remove from. Used by the "Delete
// Job" buttons on /admin (e.g. clearing test bookings out of the totals).
export async function POST(req) {
  if (!(await getStaffUser(req))) {
    return Response.json({ error: "Operator sign-in required." }, { status: 401 });
  }

  let body = null;
  try {
    body = await req.json();
  } catch {}
  const jobId = typeof body?.jobId === "string" ? body.jobId : "";
  if (!UUID_RE.test(jobId)) return Response.json({ error: "Missing or invalid jobId." }, { status: 400 });

  const { data: job, error: readError } = await supabaseAdmin.from("jobs").select("id, photo_paths").eq("id", jobId).maybeSingle();
  if (readError) {
    console.error("DELETE JOB read failed:", readError.code, readError.message);
    return Response.json({ error: "Couldn't delete the job." }, { status: 500 });
  }
  if (!job) return Response.json({ error: "That job no longer exists." }, { status: 404 });

  // Children first, so nothing is left pointing at a deleted job.
  for (const table of ["job_events", "job_assignments", "job_requests"]) {
    const { error } = await supabaseAdmin.from(table).delete().eq("job_id", jobId);
    if (error) {
      console.error(`DELETE JOB ${table} failed:`, error.code, error.message);
      return Response.json({ error: "Couldn't delete the job." }, { status: 500 });
    }
  }

  const { error: jobError } = await supabaseAdmin.from("jobs").delete().eq("id", jobId);
  if (jobError) {
    console.error("DELETE JOB jobs failed:", jobError.code, jobError.message);
    return Response.json({ error: "Couldn't delete the job." }, { status: 500 });
  }

  // Photos last: the job is already gone, so a failed cleanup only leaves
  // private files behind; it never brings the job back.
  const paths = job.photo_paths || [];
  if (paths.length) {
    const { error: photoError } = await supabaseAdmin.storage.from(PHOTO_BUCKET).remove(paths);
    if (photoError) console.error("DELETE JOB photos not removed:", photoError.message);
  }

  return Response.json({ success: true });
}
