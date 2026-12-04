import { supabaseAdmin, isAdminRequest, getStaffUser } from "@/lib/supabaseAdmin";

// Approve or reject a mover application from /admin's Applications tab.
// Operator only: signed-in staff (Authorization: Bearer <token>), or the
// legacy ADMIN_REVIEW_KEY header.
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

  return Response.json({ ok: true });
}
