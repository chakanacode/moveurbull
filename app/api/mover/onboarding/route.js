import { supabaseAdmin, getUserFromRequest } from "@/lib/supabaseAdmin";
import { validateOnboarding } from "@/lib/moverApplication";

// Stage 2 of "Become a Bull": the signed-in applicant submits their full
// profile. Writes go through the service role so the server — not the
// browser — decides application_status (stays 'pending' until an admin
// reviews it; a previously rejected applicant who resubmits goes back to
// 'pending').
export async function POST(req) {
  const user = await getUserFromRequest(req);
  if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });

  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const { errors, value } = validateOnboarding(body);
  if (Object.keys(errors).length > 0) {
    return Response.json({ error: "Please fix the highlighted fields.", fieldErrors: errors }, { status: 400 });
  }

  const { data: mover, error: fetchError } = await supabaseAdmin
    .from("movers")
    .select("id, application_status")
    .eq("user_id", user.id)
    .maybeSingle();
  if (fetchError) {
    console.error("ONBOARDING FETCH ERROR:", fetchError);
    return Response.json({ error: "Couldn't save your profile. Please try again." }, { status: 500 });
  }
  if (!mover) return Response.json({ error: "No mover account found for this login." }, { status: 404 });
  if (mover.application_status === "approved") {
    return Response.json({ error: "Your application is already approved." }, { status: 409 });
  }

  const { error: updateError } = await supabaseAdmin
    .from("movers")
    .update({
      ...value,
      application_status: "pending",
      onboarding_completed_at: new Date().toISOString(),
      reviewed_at: null,
      review_note: null,
    })
    .eq("user_id", user.id);
  if (updateError) {
    console.error("ONBOARDING UPDATE ERROR:", updateError);
    return Response.json({ error: "Couldn't save your profile. Please try again." }, { status: 500 });
  }

  return Response.json({ ok: true });
}
