import Stripe from "stripe";
import { createClient } from "@supabase/supabase-js";
import { getUserFromRequest } from "@/lib/supabaseAdmin";

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);

const supabase = createClient(
  process.env.SUPABASE_URL,
  process.env.SUPABASE_SERVICE_ROLE_KEY
);

export async function POST(req) {
  try {
    // The mover is the signed-in user (never an id from the request body).
    const user = await getUserFromRequest(req);
    if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });
    const userId = user.id;

    // 1. Get mover from DB
    const { data: mover, error } = await supabase
      .from("movers")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (error || !mover) {
      console.error("MOVER FETCH ERROR:", error);
      return Response.json({ onboarded: false });
    }

    if (!mover.stripe_account_id) {
      return Response.json({ onboarded: false });
    }

    // 2. Get Stripe account
    const account = await stripe.accounts.retrieve(
      mover.stripe_account_id
    );

    console.log("STRIPE ACCOUNT:", {
      details_submitted: account.details_submitted,
      charges_enabled: account.charges_enabled,
      payouts_enabled: account.payouts_enabled,
    });

    // ✅ CORRECT CHECK (LIVE MODE SAFE)
    const isComplete =
  account.details_submitted &&
  account.charges_enabled &&
  account.payouts_enabled;

    // 3. Update DB if complete
    if (isComplete) {
      await supabase
        .from("movers")
        .update({
          stripe_onboarded: true,
        })
        .eq("user_id", userId);
    }

    return Response.json({
      onboarded: isComplete,
    });

  } catch (err) {
    console.error("STRIPE STATUS ERROR:", err);
    return Response.json({ onboarded: false }, { status: 500 });
  }
}