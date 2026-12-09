import { supabaseAdmin, getUserFromRequest } from "@/lib/supabaseAdmin";
import { getStripe } from "@/lib/stripe";

// One-time sign-in link to the signed-in mover's Stripe Express dashboard,
// where they see their payouts and can change their bank details.
export async function POST(req) {
  try {
    const user = await getUserFromRequest(req);
    if (!user) return Response.json({ error: "Please log in again." }, { status: 401 });

    const { data: mover } = await supabaseAdmin
      .from("movers")
      .select("stripe_account_id")
      .eq("user_id", user.id)
      .maybeSingle();
    if (!mover?.stripe_account_id) {
      return Response.json({ error: "Connect your bank account first." }, { status: 409 });
    }

    const link = await getStripe().accounts.createLoginLink(mover.stripe_account_id);
    return Response.json({ url: link.url });
  } catch (err) {
    console.error("STRIPE DASHBOARD LINK ERROR:", err?.type || "", err?.code || "", err?.message || err);
    return Response.json({ error: "Couldn't open Stripe right now. Finish bank setup first, or try again." }, { status: 500 });
  }
}
