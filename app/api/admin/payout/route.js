import { supabaseAdmin, getStaffUser } from "@/lib/supabaseAdmin";
import { getStripe, isPayoutReady, isMissingAccountError, moverPayoutCents, formatCents } from "@/lib/stripe";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// Typo guard: a single payout above this is refused here (pay it from the
// Stripe dashboard instead). A normal job is $20/hr x a few hours.
const MAX_PAYOUT_CENTS = 100000; // $1,000

const fail = (status, error) => Response.json({ success: false, error }, { status });

// Operator only: pays one mover for one job through Stripe.
//
// The amount is worked out HERE from the job (hours x the mover's hourly
// rate), never taken from the browser. Money moves from MoveUrBull's Stripe
// balance to the mover's connected Express account; Stripe then deposits it
// in their bank on their payout schedule.
//
// Can't pay twice: before sending, it looks in Stripe for an earlier
// transfer for this exact assignment, and the transfer itself carries an
// idempotency key, so a double-click or a retry returns the first transfer.
export async function POST(req) {
  if (!(await getStaffUser(req))) return fail(401, "Operator sign-in required.");

  let body = null;
  try {
    body = await req.json();
  } catch {}
  const assignmentId = typeof body?.assignmentId === "string" ? body.assignmentId : "";
  if (!UUID_RE.test(assignmentId)) return fail(400, "Missing or invalid assignmentId.");

  const { data: assignment, error: aErr } = await supabaseAdmin
    .from("job_assignments")
    .select("*")
    .eq("id", assignmentId)
    .maybeSingle();
  if (aErr) {
    console.error("PAYOUT assignment lookup failed:", aErr.code, aErr.message);
    return fail(500, "Couldn't load this payout.");
  }
  if (!assignment) return fail(404, "That crew assignment no longer exists.");
  if (assignment.tracking_status === "paid_out") return fail(409, "This mover is already marked as paid for this job.");
  if (assignment.tracking_status !== "completed") return fail(409, "The mover hasn't marked this job complete yet.");

  const [{ data: job }, { data: mover }] = await Promise.all([
    supabaseAdmin.from("jobs").select("*").eq("id", assignment.job_id).maybeSingle(),
    supabaseAdmin.from("movers").select("user_id, first_name, last_name, stripe_account_id").eq("user_id", assignment.mover_id).maybeSingle(),
  ]);
  if (!job) return fail(404, "That job no longer exists.");
  if (!mover) return fail(404, "That mover no longer exists.");
  const moverName = [mover.first_name, mover.last_name].filter(Boolean).join(" ") || "This mover";
  if (!mover.stripe_account_id) return fail(409, `${moverName} hasn't connected a bank account through Stripe yet.`);

  const amount = moverPayoutCents(job);
  if (amount <= 0) return fail(409, "This payout works out to $0. Set the job's hours first (Edit Job).");
  if (amount > MAX_PAYOUT_CENTS) return fail(409, `This payout is ${formatCents(amount)}, over the ${formatCents(MAX_PAYOUT_CENTS)} limit for one click. Check the job's hours, or pay it from the Stripe dashboard.`);

  const record = (transfer) =>
    supabaseAdmin
      .from("job_assignments")
      .update({
        tracking_status: "paid_out",
        payout_method: "stripe",
        payout_cents: transfer.amount,
        stripe_transfer_id: transfer.id,
        paid_out_at: new Date((transfer.created || Date.now() / 1000) * 1000).toISOString(),
      })
      .eq("id", assignment.id);

  try {
    const stripe = getStripe();
    const transferGroup = `job_${job.id}`;

    // 1) Already paid in Stripe (even if our record says otherwise)?
    const earlier = await stripe.transfers.list({ transfer_group: transferGroup, limit: 100 });
    const prior = earlier.data.find((t) => t.metadata?.assignment_id === assignment.id && !t.reversed);
    if (prior) {
      const { error } = await record(prior);
      if (error) console.error("PAYOUT record (earlier transfer) failed:", error.code, error.message);
      return Response.json({ success: true, alreadyPaid: true, amountCents: prior.amount, transferId: prior.id });
    }

    // 2) The mover's account can receive money?
    let account = null;
    try {
      account = await stripe.accounts.retrieve(mover.stripe_account_id);
    } catch (err) {
      if (!isMissingAccountError(err)) throw err;
    }
    if (!isPayoutReady(account)) {
      return fail(409, `${moverName}'s Stripe account isn't ready for payouts yet. Ask them to finish "Connect Bank Account" in the mover app.`);
    }

    // 3) Enough money in MoveUrBull's Stripe balance?
    const balance = await stripe.balance.retrieve();
    const sum = (list) => (list || []).filter((b) => b.currency === "usd").reduce((n, b) => n + b.amount, 0);
    const available = sum(balance.available);
    if (available < amount) {
      const pending = sum(balance.pending);
      return fail(
        409,
        `Not enough in your Stripe balance yet: ${formatCents(available)} available${pending > 0 ? ` (${formatCents(pending)} still on its way from customer payments)` : ""}. This payout needs ${formatCents(amount)}.`
      );
    }

    // 4) Send it.
    const when = job.date || job.move_date || "";
    const transfer = await stripe.transfers.create(
      {
        amount,
        currency: "usd",
        destination: mover.stripe_account_id,
        transfer_group: transferGroup,
        description: `MoveUrBull move${when ? ` ${when}` : ""}: ${moverName}`,
        metadata: { assignment_id: assignment.id, job_id: job.id, mover_user_id: mover.user_id },
      },
      { idempotencyKey: `payout-${assignment.id}-${amount}` }
    );

    const { error: saveError } = await record(transfer);
    if (saveError) {
      // The money went out; only our record failed. Clicking Pay again finds
      // this transfer in step 1 and records it instead of paying twice.
      console.error("PAYOUT SENT BUT NOT RECORDED:", transfer.id, saveError.code, saveError.message);
      return Response.json({ success: true, amountCents: transfer.amount, transferId: transfer.id, warning: "Paid, but the dashboard couldn't record it. Refresh and click Pay again to record it; it won't pay twice." });
    }

    return Response.json({ success: true, amountCents: transfer.amount, transferId: transfer.id });
  } catch (err) {
    console.error("PAYOUT ERROR:", err?.type || "", err?.code || "", err?.message || err);
    const stripeMessage = err?.type && String(err.type).startsWith("Stripe") ? err.message : null;
    return fail(502, stripeMessage ? `Stripe refused the payout: ${stripeMessage}` : "The payout didn't go through. Nothing was sent.");
  }
}
