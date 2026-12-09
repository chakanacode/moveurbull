import { getStaffUser } from "@/lib/supabaseAdmin";
import { getStripe, stripeMode } from "@/lib/stripe";

// Operator only: MoveUrBull's Stripe balance, so /admin can show what's
// available for mover payouts. `pending` is customer money Stripe hasn't
// released yet (card payments usually take about 2 business days).
export async function GET(req) {
  if (!(await getStaffUser(req))) {
    return Response.json({ error: "Operator sign-in required." }, { status: 401 });
  }
  try {
    const balance = await getStripe().balance.retrieve();
    const sum = (list) => (list || []).filter((b) => b.currency === "usd").reduce((n, b) => n + b.amount, 0);
    return Response.json({ mode: stripeMode(), availableCents: sum(balance.available), pendingCents: sum(balance.pending) });
  } catch (err) {
    console.error("STRIPE BALANCE ERROR:", err?.type || "", err?.code || "", err?.message || err);
    return Response.json({ error: "Couldn't load the Stripe balance." }, { status: 502 });
  }
}
