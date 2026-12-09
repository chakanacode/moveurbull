import { supabaseAdmin, getUserFromRequest } from "@/lib/supabaseAdmin";
import { getStripe, isPayoutReady, isMissingAccountError } from "@/lib/stripe";

// Is the signed-in mover's Stripe account ready to receive payouts? Keeps
// movers.stripe_onboarded in step with Stripe (both ways: Stripe can also
// pause an account, e.g. when it needs more information).
export async function POST(req) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });

    const { data: mover, error } = await supabaseAdmin
      .from("movers")
      .select("user_id, stripe_account_id, stripe_onboarded")
      .eq("user_id", user.id)
      .maybeSingle();
    if (error || !mover) {
      if (error) console.error("STRIPE STATUS mover lookup failed:", error.code, error.message);
      return Response.json({ onboarded: false });
    }
    if (!mover.stripe_account_id) return Response.json({ onboarded: false });

    let ready = false;
    try {
      const account = await getStripe().accounts.retrieve(mover.stripe_account_id);
      ready = isPayoutReady(account);
    } catch (err) {
      // An id that doesn't exist for this key (e.g. test account, live key)
      // just means "not set up yet"; /api/stripe/connect makes a new one.
      if (!isMissingAccountError(err)) throw err;
    }

    if (ready !== Boolean(mover.stripe_onboarded)) {
      await supabaseAdmin.from("movers").update({ stripe_onboarded: ready }).eq("user_id", user.id);
    }

    return Response.json({ onboarded: ready });
  } catch (err) {
    console.error("STRIPE STATUS ERROR:", err?.type || "", err?.code || "", err?.message || err);
    return Response.json({ onboarded: false }, { status: 500 });
  }
}
