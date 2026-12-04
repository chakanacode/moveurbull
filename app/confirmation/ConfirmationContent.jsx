"use client";
// The /confirmation details. This is the ONLY component that calls
// useSearchParams(), and app/confirmation/page.js renders it inside a
// <Suspense> boundary — which Next.js requires so the page can still be
// prerendered (the static HTML shows the loading fallback; this fills in
// once the URL is read in the browser).
//
// Reads, all optional:
//   ref (or bookingRef), address, date (YYYY-MM-DD), time, movers, hours, price
import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { format } from "date-fns";
import styles from "./confirmation.module.css";

const clean = (value, max) => (value || "").trim().slice(0, max);

// "2026-12-12" -> "Saturday, December 12, 2026" (as a local date, so it
// never shifts a day). Anything else is shown as given.
function formatDate(value) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return value;
  const date = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return Number.isNaN(date.getTime()) ? value : format(date, "EEEE, MMMM d, yyyy");
}

// A positive number from the URL, or null if it isn't one.
function positiveNumber(value) {
  const n = Number(value);
  return value !== "" && Number.isFinite(n) && n > 0 ? n : null;
}

// The booking as passed in the URL. Values that aren't valid (a price of
// "abc", movers of "-2") are dropped rather than shown broken.
function readBooking(params) {
  const ref = clean(params.get("ref") || params.get("bookingRef"), 24);
  const address = clean(params.get("address"), 300);
  const date = clean(params.get("date"), 40);
  const time = clean(params.get("time"), 20);
  const movers = positiveNumber(clean(params.get("movers"), 4));
  const hours = positiveNumber(clean(params.get("hours"), 6));
  const rawPrice = clean(params.get("price"), 20).replace(/^\$/, "");
  const amount = Number(rawPrice);
  const price = rawPrice !== "" && Number.isFinite(amount) && amount >= 0 ? amount : null;
  return {
    ref,
    address,
    date: formatDate(date),
    time,
    movers: movers !== null && Number.isInteger(movers) ? movers : null,
    hours,
    price,
    hasDetails: Boolean(ref || address || date || time || movers || hours || price !== null),
  };
}

const money = (n) => n.toLocaleString("en-US", { style: "currency", currency: "USD" });

function Logo() {
  return <Image src="/logo.png" width={84} height={84} alt="MoveUrBull" className={styles.logo} priority />;
}

export default function ConfirmationContent() {
  const params = useSearchParams();
  const booking = readBooking(params);

  // No booking details in the link: say so plainly and offer a way on.
  if (!booking.hasDetails) {
    return (
      <div className={styles.card}>
        <Logo />
        <h1 className={styles.title}>Booking details unavailable</h1>
        <p className={styles.lead}>
          We couldn&apos;t find booking details in this link. Your booking itself isn&apos;t affected. You can look
          it up with the email you booked with.
        </p>
        <div className={styles.actions}>
          <Link href="/edit-move" className={styles.primary}>Find my booking</Link>
          <Link href="/" className={styles.secondary}>Return home</Link>
        </div>
      </div>
    );
  }

  const rows = [
    booking.ref && ["Reference", booking.ref],
    booking.address && ["Address", booking.address],
    booking.date && ["Date", booking.date],
    booking.time && ["Time", booking.time],
    booking.movers && ["Movers", `${booking.movers} ${booking.movers === 1 ? "mover" : "movers"}`],
    booking.hours && ["Est. hours", `${booking.hours} ${booking.hours === 1 ? "hour" : "hours"}`],
  ].filter(Boolean);

  return (
    <div className={styles.card}>
      <Logo />
      <span className={styles.check} aria-hidden="true">
        <svg viewBox="0 0 24 24">
          <path d="m5 12.5 4.5 4.5L19 7.5" />
        </svg>
      </span>
      <h1 className={styles.title}>Booking Confirmed</h1>
      <p className={styles.lead}>Your movers are being scheduled.</p>

      {rows.length > 0 && (
        <dl className={styles.details}>
          {rows.map(([label, value]) => (
            <div key={label} className={styles.row}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {booking.price !== null && (
        <div className={styles.total}>
          <p className={styles.totalLabel}>Estimated total</p>
          <p className={styles.totalAmount}>{money(booking.price)}</p>
          <p className={styles.totalNote}>Estimate only. Your final charge is based on actual time worked.</p>
        </div>
      )}

      <div className={styles.actions}>
        <Link href="/" className={styles.secondary}>Return home</Link>
      </div>
    </div>
  );
}
