import { supabaseAdmin, getStaffUser } from "@/lib/supabaseAdmin";
import { PHOTO_BUCKET } from "@/lib/movePhotos";

// Operator only: short-lived (1 hour) view links for a booking's photos.
export async function GET(req) {
  if (!(await getStaffUser(req))) {
    return Response.json({ error: "Operator sign-in required." }, { status: 401 });
  }
  const jobId = new URL(req.url).searchParams.get("jobId");
  if (!jobId) return Response.json({ error: "Missing jobId." }, { status: 400 });

  const { data: job, error } = await supabaseAdmin.from("jobs").select("photo_paths").eq("id", jobId).maybeSingle();
  if (error) return Response.json({ error: "Couldn't load photos." }, { status: 500 });
  const paths = job?.photo_paths || [];
  if (paths.length === 0) return Response.json({ photos: [] });

  const { data: signed, error: signError } = await supabaseAdmin.storage.from(PHOTO_BUCKET).createSignedUrls(paths, 3600);
  if (signError) return Response.json({ error: "Couldn't load photos." }, { status: 500 });
  return Response.json({ photos: (signed || []).filter((s) => s.signedUrl).map((s) => ({ path: s.path, url: s.signedUrl })) });
}
