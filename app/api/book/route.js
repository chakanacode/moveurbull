import { createHash, randomBytes } from "node:crypto";
import { sendEmail, EmailNotConfiguredError } from "@/lib/email";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { CUSTOMER_RATE, MOVER_RATE, MIN_MOVERS, MAX_MOVERS, BOOKABLE_HOURS, estimateCents, formatDollars } from "@/lib/pricing";
import { formatPhone } from "@/lib/moverApplication";
import { MAX_PHOTOS, MAX_DESCRIPTION, PHOTO_PATH_RE } from "@/lib/movePhotos";

// (The Resend client is created on first send — see lib/email.js — not
// here at import time, which broke `next build` without RESEND_API_KEY.)
// Set MAIL_FROM (e.g. "MoveUrBull <bookings@moveurbull.com>") once the
// domain is verified in Resend; until then Resend's sandbox sender only
// delivers to the account owner's own address.
const MAIL_FROM = process.env.MAIL_FROM || "MoveUrBull <onboarding@resend.dev>";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

const str = (v, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const esc = (v) =>
  String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function makeRef() {
  const bytes = randomBytes(6);
  let out = "";
  for (const b of bytes) out += REF_ALPHABET[b % REF_ALPHABET.length];
  return `MUB-${out}`;
}

// Creates a booking. All validation and pricing happen here (never trust
// the browser's price). Returns the booking reference; also generates the
// secret customer-link token (only its hash is stored) for the Phase 3
// customer move page.
export async function POST(req) {
  let body;
  try {
    body = await req.json();
  } catch {
    return Response.json({ success: false, error: "Invalid request." }, { status: 400 });
  }

  const v = {
    firstName: str(body.firstName, 60),
    lastName: str(body.lastName, 60),
    phone: formatPhone(str(body.phone, 30)),
    email: str(body.email, 254).toLowerCase(),
    address: str(body.address),
    address2: str(body.address2),
    date: str(body.date, 10),
    time: str(body.time, 8),
    notes: str(body.notes, MAX_DESCRIPTION),
    photoPaths: Array.isArray(body.photoPaths) ? body.photoPaths.filter((x) => typeof x === "string") : [],
    movers: Number(body.movers),
    hours: Number(body.hours),
  };

  const errors = {};
  if (!v.firstName) errors.firstName = "First name is required";
  if (!v.lastName) errors.lastName = "Last name is required";
  if (!/^\(\d{3}\) \d{3}-\d{4}$/.test(v.phone)) errors.phone = "Enter a complete 10-digit phone number";
  if (!EMAIL_RE.test(v.email)) errors.email = "Enter a valid email address";
  if (!v.address) errors.address = "Pickup address is required";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v.date)) errors.date = "Pick a date";
  else {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    if (new Date(`${v.date}T00:00:00`) < today) errors.date = "Pick a date in the future";
  }
  if (!/^\d{2}:\d{2}(:\d{2})?$/.test(v.time)) errors.time = "Pick a time";
  if (!Number.isInteger(v.movers) || v.movers < MIN_MOVERS || v.movers > MAX_MOVERS) errors.movers = "Choose how many movers";
  if (!BOOKABLE_HOURS.includes(v.hours)) errors.hours = "Choose an estimated duration";
  if (v.photoPaths.length > MAX_PHOTOS || v.photoPaths.some((x) => !PHOTO_PATH_RE.test(x))) {
    errors.photos = "There was a problem with your photos. Please remove them and try again.";
  }
  if (Object.keys(errors).length) {
    return Response.json({ success: false, error: "Please fix the highlighted fields.", fieldErrors: errors }, { status: 400 });
  }

  const quoteCents = estimateCents(v.movers, v.hours);
  const token = randomBytes(32).toString("base64url");
  const tokenHash = createHash("sha256").update(token).digest("hex");

  let job = null;
  let lastError = null;
  // Until the Phase 0 migration adds booking_ref/access_token_hash, fall
  // back to inserting without them so bookings never stop working.
  let withRefs = true;
  let withPhotos = true;
  for (let attempt = 0; attempt < 6 && !job; attempt++) {
    const bookingRef = makeRef();
    // Until the migrations add these columns, fall back to inserting
    // without them so bookings never stop working.
    const refs = withRefs
      ? { booking_ref: bookingRef, access_token_hash: tokenHash, ...(withPhotos && v.photoPaths.length ? { photo_paths: v.photoPaths } : {}) }
      : {};
    const { data, error } = await supabaseAdmin
      .from("jobs")
      .insert([
        {
          ...refs,
          first_name: v.firstName,
          last_name: v.lastName,
          phone: v.phone,
          email: v.email,
          address: v.address,
          second_address: v.address2 || null,
          date: v.date,
          time: v.time.length === 5 ? `${v.time}:00` : v.time,
          notes: v.notes || null,
          movers_needed: v.movers,
          movers_assigned: 0,
          hours: v.hours,
          customer_price_per_hour: CUSTOMER_RATE,
          mover_pay_per_hour: MOVER_RATE,
          quoted_price: quoteCents / 100,
          status: "pending",
        },
      ])
      .select(withRefs ? "id, booking_ref" : "id")
      .single();
    if (data) job = data;
    else {
      lastError = error;
      const missingColumn = error?.code === "PGRST204" || error?.code === "42703";
      if (missingColumn && withPhotos && v.photoPaths.length) {
        withPhotos = false; // photo migration not run yet
        continue;
      }
      if (missingColumn && withRefs) {
        withRefs = false;
        continue;
      }
      if (error?.code !== "23505") break; // only retry on a ref collision
    }
  }
  if (job && !job.booking_ref) job.booking_ref = null;

  if (!job) {
    console.error("BOOKING INSERT ERROR:", lastError);
    const needsMigration = lastError?.code === "PGRST204" || lastError?.code === "42703";
    return Response.json(
      {
        success: false,
        error: needsMigration
          ? "Booking isn't set up yet (database migration missing). Please call (813) 608-0788."
          : "We couldn't save your booking. Please try again or call (813) 608-0788.",
      },
      { status: 500 }
    );
  }

  // Confirmation email. The booking is already saved, so a failed email
  // must not turn into a booking error (the customer would retry and book
  // twice) — but it's never silent: it's logged loudly and reported back
  // as emailSent: false.
  let emailSent = false;
  try {
    await sendEmail({
      from: MAIL_FROM,
      to: v.email,
      subject: job.booking_ref ? `We got your move request — ${job.booking_ref}` : "We got your move request",
      html: `
        <h2>Thanks, ${esc(v.firstName)} — your move request is in!</h2>
        ${job.booking_ref ? `<p>Booking reference: <strong>${esc(job.booking_ref)}</strong></p>` : ""}
        <p>We'll confirm your crew shortly.</p>
        <p><strong>Date:</strong> ${esc(v.date)} at ${esc(v.time.slice(0, 5))}<br/>
        <strong>Pickup:</strong> ${esc(v.address)}<br/>
        ${v.address2 ? `<strong>Destination:</strong> ${esc(v.address2)}<br/>` : ""}
        <strong>Crew:</strong> ${v.movers} mover${v.movers === 1 ? "" : "s"} · est. ${v.hours} hrs<br/>
        <strong>Estimate:</strong> ${formatDollars(quoteCents)}</p>
        ${v.photoPaths.length ? `<p>We received ${v.photoPaths.length} photo${v.photoPaths.length === 1 ? "" : "s"} of your move — thanks!</p>` : ""}
        <p style="color:#666;font-size:13px">Estimate only — the final charge is based on actual time worked
        ($${CUSTOMER_RATE}/mover/hr, 2-hour minimum, billed in 15-minute increments, travel included).</p>
        <p>Questions? Call (813) 608-0788.</p>
      `,
    });
    emailSent = true;
  } catch (err) {
    if (err instanceof EmailNotConfiguredError) {
      console.error(`BOOKING EMAIL NOT SENT (${job.booking_ref || "no ref"}): ${err.message}`);
    } else {
      console.error(`BOOKING EMAIL ERROR (${job.booking_ref || "no ref"}):`, err);
    }
  }

  return Response.json({ success: true, bookingRef: job.booking_ref, token: job.booking_ref ? token : null, emailSent });
}
