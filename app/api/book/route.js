import { createHash, randomBytes } from "node:crypto";
import { after } from "next/server";
import { sendEmail, logEmailError } from "@/lib/email";
import { bookingReceived, adminNewBooking, adminRecipients } from "@/lib/emails";
import { supabaseAdmin } from "@/lib/supabaseAdmin";
import { CUSTOMER_RATE, MOVER_RATE, MIN_MOVERS, MAX_MOVERS, BOOKABLE_HOURS, estimateCents } from "@/lib/pricing";
import { formatPhone } from "@/lib/moverApplication";
import { MAX_PHOTOS, MAX_DESCRIPTION, PHOTO_PATH_RE } from "@/lib/movePhotos";

// Emails go through lib/email.js (sender MAIL_FROM, reply-to MAIL_REPLY_TO)
// with templates from lib/emails/. The Resend client is created on first
// send, not at import time, which broke `next build` without RESEND_API_KEY.

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const REF_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O/1/I

const str = (v, max = 500) => (typeof v === "string" ? v.trim().slice(0, max) : "");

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

  // The booking row (the same on every insert attempt below).
  const row = {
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
  };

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
      .insert([{ ...refs, ...row }])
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

  // The booking is saved. Both emails below describe it exactly as stored.
  // Photos only count if they were stored with it (the photo column
  // fallback above can drop them).
  const saved = {
    ...row,
    id: job.id,
    booking_ref: job.booking_ref,
    photo_count: withRefs && withPhotos ? v.photoPaths.length : 0,
  };
  const ref = job.booking_ref || `job-${job.id}`;

  // 1) Customer "request received" email. A failed email must never turn
  // into a booking error (the customer would retry and book twice) — but
  // it's never silent either: it's logged and reported back as
  // emailSent: false. The idempotency key means a retried send can't
  // deliver it twice.
  let emailSent = false;
  try {
    await sendEmail(
      { to: v.email, ...bookingReceived(saved), tags: [{ name: "category", value: "booking_received" }] },
      { idempotencyKey: `booking-received/${ref}` }
    );
    emailSent = true;
  } catch (err) {
    logEmailError(`booking-received ${ref}`, err);
  }

  // 2) Operator alert, sent after the response (next/server after()) so the
  // customer never waits on it. Reply-to is the customer. Same rule: a
  // failure is logged, never turned into a booking error.
  after(async () => {
    const to = adminRecipients();
    if (!to.length) {
      console.error(`EMAIL NOT SENT (admin-new-booking ${ref}): ADMIN_NOTIFY_EMAIL is not set on the server.`);
      return;
    }
    try {
      await sendEmail(
        { to, replyTo: v.email, ...adminNewBooking(saved), tags: [{ name: "category", value: "admin_new_booking" }] },
        { idempotencyKey: `admin-new-booking/${ref}` }
      );
    } catch (err) {
      logEmailError(`admin-new-booking ${ref}`, err);
    }
  });

  return Response.json({ success: true, bookingRef: job.booking_ref, token: job.booking_ref ? token : null, emailSent });
}
