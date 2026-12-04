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

    console.log("CONNECT HIT FOR USER:", userId);

    // 1. Create Stripe account
    const account = await stripe.accounts.create({
      type: "express",
    });

    console.log("STRIPE ACCOUNT CREATED:", account.id);

    // 2. SAVE TO DB (THIS WAS FAILING BEFORE)
    const { error } = await supabase
      .from("movers")
      .update({
        stripe_account_id: account.id,
      })
      .eq("user_id", userId);

    if (error) {
      console.error("SUPABASE UPDATE ERROR:", error);
    } else {
      console.log("SAVED STRIPE ID TO DB");
    }

    // 3. Create onboarding link
    const accountLink = await stripe.accountLinks.create({
      account: account.id,
      refresh_url: "http://localhost:3000/mover",
      return_url: "http://localhost:3000/mover",
      type: "account_onboarding",
    });

    return Response.json({
      url: accountLink.url,
    });

  } catch (err) {
    console.error("STRIPE CONNECT ERROR:", err);
    return Response.json({ error: "failed" }, { status: 500 });
  }
}