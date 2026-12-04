import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { validateRegistration } from "@/lib/moverApplication";

// Stage 1 of "Become a Bull": creates the Supabase Auth account (Supabase
// hashes the password with bcrypt — it is never stored or logged here) and
// the matching `movers` row with application_status 'pending'. The browser
// then signs in with the same credentials through the normal login flow.
export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ error: "Invalid request." }, { status: 400 });
  }

  const { errors, value } = validateRegistration(body);
  if (Object.keys(errors).length > 0) {
    return Response.json({ error: "Please fix the highlighted fields.", fieldErrors: errors }, { status: 400 });
  }

  const duplicate = () =>
    Response.json(
      { error: "An account with this email already exists. Log in instead.", fieldErrors: { email: "This email is already registered" } },
      { status: 409 }
    );

  // Duplicate check against existing mover profiles (case-insensitive).
  const { data: existing, error: lookupError } = await supabaseAdmin
    .from("movers")
    .select("id")
    .ilike("email", value.email.replace(/[%_\\]/g, (c) => `\\${c}`))
    .limit(1);
  if (lookupError) {
    console.error("MOVER REGISTER LOOKUP ERROR:", lookupError);
    return Response.json({ error: "Couldn't create your account right now. Please try again." }, { status: 500 });
  }
  if (existing?.length) return duplicate();

  const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
    email: value.email,
    password: value.password,
    email_confirm: true,
    user_metadata: { first_name: value.firstName, last_name: value.lastName, role: "mover" },
  });
  if (createError || !created?.user) {
    const msg = String(createError?.message || "").toLowerCase();
    if (createError?.code === "email_exists" || msg.includes("already") || createError?.status === 422) return duplicate();
    if (createError?.code === "weak_password") {
      return Response.json({ error: createError.message, fieldErrors: { password: createError.message } }, { status: 400 });
    }
    console.error("MOVER REGISTER AUTH ERROR:", createError);
    return Response.json({ error: "Couldn't create your account right now. Please try again." }, { status: 500 });
  }

  const { error: insertError } = await supabaseAdmin.from("movers").insert([
    {
      user_id: created.user.id,
      email: value.email,
      first_name: value.firstName,
      last_name: value.lastName,
      phone: value.phone,
      application_status: "pending",
    },
  ]);
  if (insertError) {
    // Roll back the auth account so the email isn't stuck half-registered.
    await supabaseAdmin.auth.admin.deleteUser(created.user.id).catch(() => {});
    if (insertError.code === "23505") return duplicate();
    console.error("MOVER REGISTER INSERT ERROR:", insertError);
    const needsMigration = insertError.code === "PGRST204" || insertError.code === "42703";
    return Response.json(
      {
        error: needsMigration
          ? "Mover sign-up isn't set up yet (database migration missing). Please contact MoveUrBull."
          : "Couldn't create your account right now. Please try again.",
      },
      { status: 500 }
    );
  }

  return Response.json({ ok: true });
}
