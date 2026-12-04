// Server-only Supabase client (service role). Import ONLY from route
// handlers under app/api — never from a client component.
import { createClient } from "@supabase/supabase-js";

export const supabaseAdmin = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_SERVICE_ROLE_KEY, {
  auth: { persistSession: false, autoRefreshToken: false },
});

// Resolves the signed-in user from the request's "Authorization: Bearer
// <access token>" header (the token supabase-js keeps in the browser).
export async function getUserFromRequest(req) {
  const header = req.headers.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  if (!token) return null;
  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data?.user) return null;
  return data.user;
}

// Admin review routes are guarded by a shared secret (ADMIN_REVIEW_KEY in
// .env.local) because the /admin page itself has no login. Fails closed:
// with no key configured, nobody can approve or reject.
export function isAdminRequest(req) {
  const expected = process.env.ADMIN_REVIEW_KEY;
  if (!expected) return false;
  const given = req.headers.get("x-admin-key") || "";
  if (given.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < given.length; i++) diff |= given.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

// The signed-in operator (a row in public.staff), or null. Used by every
// operator-only route (notifications, application review, and later the
// timer / invoices).
export async function getStaffUser(req) {
  const user = await getUserFromRequest(req);
  if (!user) return null;
  const { data } = await supabaseAdmin.from("staff").select("user_id").eq("user_id", user.id).maybeSingle();
  return data ? user : null;
}
