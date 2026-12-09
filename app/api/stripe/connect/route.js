import { supabaseAdmin, getUserFromRequest } from "@/lib/supabaseAdmin";
import { getStripe, isMissingAccountError } from "@/lib/stripe";

// Mover bank setup (Stripe Connect Express). Returns a Stripe-hosted
// onboarding link for the signed-in mover.
//
// Reuses the mover's existing Stripe account when there is one; it creates
// a new account only the first time, or when the saved id doesn't exist for
// the current key (e.g. a test-mode account after switching to live keys).
// The account only receives payouts: it asks for the `transfers` capability,
// not card payments.
export async function POST(req) {
  try {
    // The mover is the signed-in user (never an id from the request body).
    const user = await getUserFromRequest(req);
    if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });

    const { data: mover, error: moverError } = await supabaseAdmin
      .from("movers")
      .select("user_id, email, stripe_account_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (moverError) {
      console.error("STRIPE CONNECT mover lookup failed:", moverError.code, moverError.message);
      return Response.json({ error: "Couldn't start bank setup. Please try again." }, { status: 500 });
    }
    if (!mover) return Response.json({ error: "Finish your mover profile first." }, { status: 404 });

    const stripe = getStripe();
    let accountId = mover.stripe_account_id || null;

    if (accountId) {
      try {
        const existing = await stripe.accounts.retrieve(accountId);
        if (existing.deleted) accountId = null;
      } catch (err) {
        if (!isMissingAccountError(err)) throw err;
        accountId = null;
      }
    }

    if (!accountId) {
      const account = await stripe.accounts.create(
        {
          type: "express",
          country: "US",
          email: user.email || mover.email || undefined,
          capabilities: { transfers: { requested: true } },
          metadata: { mover_user_id: user.id },
        },
        // A double-click within the same minute returns the same account
        // instead of creating a second one.
        { idempotencyKey: `connect-${user.id}-${Math.floor(Date.now() / 60000)}` }
      );
      accountId = account.id;

      const { error: saveError } = await supabaseAdmin
        .from("movers")
        .update({ stripe_account_id: accountId, stripe_onboarded: false })
        .eq("user_id", user.id);
      if (saveError) {
        console.error("STRIPE CONNECT couldn't save account id:", saveError.code, saveError.message);
        return Response.json({ error: "Couldn't start bank setup. Please try again." }, { status: 500 });
      }
    }

    // Send the mover back to whichever site they started on (the live site
    // in production, localhost in development).
    const origin = new URL(req.url).origin;
    const link = await stripe.accountLinks.create({
      account: accountId,
      refresh_url: `${origin}/mover?stripe=refresh`,
      return_url: `${origin}/mover?stripe=return`,
      type: "account_onboarding",
    });

    return Response.json({ url: link.url });
  } catch (err) {
    console.error("STRIPE CONNECT ERROR:", err?.type || "", err?.code || "", err?.message || err);
    return Response.json({ error: "Couldn't start bank setup. Please try again." }, { status: 500 });
  }
}
