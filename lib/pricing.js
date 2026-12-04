// Single source of truth for MoveUrBull pricing. Imported by the booking
// form (estimate shown to customers), /api/book (stored quote), and — in
// later phases — the operator timer and final invoices.
//
// Rules (confirmed by the owner):
// - $55 per mover per hour (movers are paid $20/hr).
// - 2-hour minimum.
// - After the minimum, time is billed in 15-minute increments (rounded up).
// - The clock runs from job start to job finish, travel between locations
//   included. Only the operator starts/pauses/ends it.

export const CUSTOMER_RATE = 55;
export const MOVER_RATE = 20;
export const MIN_BILLED_MINUTES = 120;
export const BILLING_INCREMENT_MINUTES = 15;
export const MIN_MOVERS = 1;
export const MAX_MOVERS = 4;
export const BOOKABLE_HOURS = [2, 3, 4, 5];

// Estimate shown before booking: movers x hours x rate, in whole cents.
export function estimateCents(movers, hours) {
  const m = Number(movers) || 0;
  const h = Number(hours) || 0;
  return Math.round(m * h * CUSTOMER_RATE * 100);
}

// Billable minutes for a measured elapsed time: 2-hour minimum, then
// rounded UP to the next 15-minute increment.
export function billableMinutes(elapsedMs) {
  const minutes = Math.max(0, elapsedMs) / 60000;
  const rounded = Math.ceil(minutes / BILLING_INCREMENT_MINUTES) * BILLING_INCREMENT_MINUTES;
  return Math.max(MIN_BILLED_MINUTES, rounded);
}

// Labor cost for a measured elapsed time, in whole cents.
export function laborCostCents(elapsedMs, movers) {
  const m = Number(movers) || 0;
  return Math.round((billableMinutes(elapsedMs) / 60) * m * CUSTOMER_RATE * 100);
}

export function formatDollars(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}
