// Server-only Stripe helper (Stripe Connect payouts to movers). Import ONLY
// from route handlers under app/api: STRIPE_SECRET_KEY has no NEXT_PUBLIC_
// prefix, so it never reaches a browser bundle.
//
// The client is created on first use, not at import time, so `next build`
// doesn't need the key just to collect route data (same reason as
// lib/email.js).
import Stripe from "stripe";
import { MOVER_RATE } from "@/lib/pricing";

let client = null;

export function getStripe() {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("STRIPE_SECRET_KEY is not set on the server.");
  if (!client) client = new Stripe(key);
  return client;
}

// "test" or "live", from the key itself (sk_test_… / sk_live_…, rk_… too).
export function stripeMode() {
  return (process.env.STRIPE_SECRET_KEY || "").includes("_live_") ? "live" : "test";
}

// A mover's Express account can receive payouts once Stripe has their
// details, their bank account, and an active `transfers` capability.
// (charges_enabled is NOT required: movers only receive money.)
export function isPayoutReady(account) {
  return Boolean(
    account &&
      !account.deleted &&
      account.details_submitted &&
      account.payouts_enabled &&
      account.capabilities?.transfers === "active"
  );
}

// What one mover is owed for a job, in cents: their hourly rate x hours.
// Same formula the /admin dashboard shows as the per-mover payout.
export function moverPayoutCents(job) {
  const rate = Number(job?.mover_pay_per_hour) || MOVER_RATE;
  const hours = Number(job?.actual_hours || job?.hours) || 0;
  return Math.round(rate * hours * 100);
}

// True when Stripe says the account id doesn't exist for this key, e.g. a
// test-mode account id after switching to the live key, or a deleted one.
export function isMissingAccountError(err) {
  const status = err?.statusCode;
  return (status === 404 || status === 403) || err?.code === "resource_missing" || err?.code === "account_invalid";
}

export function formatCents(cents) {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}
