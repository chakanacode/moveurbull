"use client";
// Post-booking confirmation. Shown in place of the booking form once
// /api/book succeeds (Homepage's "Book" panel, embedded, or the /book page).
// Presentation only: every value comes from the booking that was just
// submitted (BookingForm's onSuccess data); nothing here talks to the
// backend.
//
// `onViewBooking` / `onReturnHome` (optional) let the homepage handle the
// two actions in place (open the Edit Move lookup with the email filled
// in / close the panel); without them they're plain links to /edit-move
// and /.
import { useEffect, useRef } from "react";
import Link from "next/link";
import { format } from "date-fns";
import styles from "./SuccessScreen.module.css";

const svg = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};
const CalendarIcon = () => (
  <svg {...svg}>
    <rect x="3.5" y="5" width="17" height="15.5" rx="2" />
    <path d="M3.5 10h17M8 3v4M16 3v4" />
  </svg>
);
const PinIcon = () => (
  <svg {...svg}>
    <path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21Z" />
    <circle cx="12" cy="9.5" r="2.5" />
  </svg>
);
const CrewIcon = () => (
  <svg {...svg}>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 4.6a3.5 3.5 0 0 1 0 6.8M18.5 13.8A6.5 6.5 0 0 1 21.5 20" />
  </svg>
);
const ClockIcon = () => (
  <svg {...svg}>
    <circle cx="12" cy="12" r="8.5" />
    <path d="M12 7.5V12l3 2" />
  </svg>
);

// "2026-12-12" -> "Saturday, December 12, 2026" (parsed as a local date,
// so it never shifts a day); falls back to the raw value.
function formatMoveDate(value) {
  const [y, m, d] = String(value || "").split("-").map(Number);
  const date = new Date(y, (m || 1) - 1, d || 1);
  if (!y || !m || !d || Number.isNaN(date.getTime())) return value || "";
  return format(date, "EEEE, MMMM d, yyyy");
}

const money = (n) =>
  Number(n || 0).toLocaleString("en-US", { style: "currency", currency: "USD" });

const NEXT_STEPS = [
  { title: "Confirmation", text: "Your booking confirmation is sent by email." },
  { title: "24-hour check-in", text: "We'll reach out 24 hours before your move to make sure everything is ready." },
  {
    title: "Moving day",
    text: "We'll notify you when your movers are on the way and when they arrive. Your operator starts the official timer when work begins.",
  },
];

export default function SuccessScreen({ data, embedded = false, onViewBooking, onReturnHome }) {
  const { form = {}, movers, hours, hoursLabel, total, timeLabel, bookingRef } = data || {};
  const rootRef = useRef(null);

  // The form was taller than this screen: bring the confirmation into view.
  useEffect(() => {
    rootRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const name = [form.firstName, form.lastName].filter(Boolean).join(" ");
  const extra = [
    name && ["Name", name],
    form.phone && ["Phone", form.phone],
    form.email && ["Email", form.email],
    form.address2 && ["Second location", form.address2],
    form.notes && ["Notes", form.notes],
  ].filter(Boolean);

  const viewBooking = onViewBooking ? (
    <button type="button" className={styles.primary} onClick={onViewBooking}>
      View my booking
    </button>
  ) : (
    <Link href="/edit-move" className={styles.primary}>
      View my booking
    </Link>
  );
  const returnHome = onReturnHome ? (
    <button type="button" className={styles.secondary} onClick={onReturnHome}>
      Return home
    </button>
  ) : (
    <Link href="/" className={styles.secondary}>
      Return home
    </Link>
  );

  const content = (
    <div ref={rootRef} className={styles.root}>
      {/* ---- Header: the focal point ---- */}
      <header className={styles.header}>
        <div className={styles.check} aria-hidden="true">
          <svg viewBox="0 0 52 52">
            <path d="M15 27.5l7.5 7.5L38 18.5" />
          </svg>
        </div>
        <p className={styles.badge}>
          Booking confirmed
          {bookingRef && (
            <>
              <span className={styles.badgeDot} aria-hidden="true">·</span>
              <span className={styles.badgeRef}>Ref {bookingRef}</span>
            </>
          )}
        </p>
        <h2 className={styles.title}>Your move is booked!</h2>
        <p className={styles.message}>Thanks for choosing MoveUrBull. We&apos;ve got you covered.</p>
      </header>

      <div className={styles.grid}>
        {/* ---- Booking summary ---- */}
        <section className={styles.summary} aria-labelledby="booking-summary-title">
          <h3 id="booking-summary-title" className={styles.cardTitle}>Booking summary</h3>
          <dl className={styles.facts}>
            <div className={`${styles.fact} ${styles.factWide}`}>
              <span className={styles.factIcon}><CalendarIcon /></span>
              <dt>Date &amp; time</dt>
              <dd>
                {formatMoveDate(form.date)}
                {timeLabel && <span className={styles.factSub}>{" "}at {timeLabel}</span>}
              </dd>
            </div>
            <div className={`${styles.fact} ${styles.factWide}`}>
              <span className={styles.factIcon}><PinIcon /></span>
              <dt>Starting address</dt>
              <dd>{form.address}</dd>
            </div>
            <div className={styles.fact}>
              <span className={styles.factIcon}><CrewIcon /></span>
              <dt>Movers</dt>
              <dd>
                {movers} {movers === 1 ? "mover" : "movers"}
              </dd>
            </div>
            <div className={styles.fact}>
              <span className={styles.factIcon}><ClockIcon /></span>
              <dt>Estimated hours</dt>
              <dd>{hoursLabel || `${hours} hours`}</dd>
            </div>
          </dl>

          <div className={styles.total}>
            <div>
              <p className={styles.totalLabel}>Estimated total</p>
              <p className={styles.totalAmount}>{money(total)}</p>
            </div>
            <p className={styles.totalNote}>
              An estimate, not a final charge. You&apos;re billed for actual time worked on your operator&apos;s
              official timer: 2-hour minimum, then 15-minute increments.
            </p>
          </div>

          {extra.length > 0 && (
            <details className={styles.more}>
              <summary>View additional booking details</summary>
              <dl className={styles.moreList}>
                {extra.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </details>
          )}
        </section>

        {/* ---- What happens next ---- */}
        <section className={styles.next} aria-labelledby="next-steps-title">
          <h3 id="next-steps-title" className={styles.nextTitle}>What happens next?</h3>
          <ol className={styles.steps}>
            {NEXT_STEPS.map((s, i) => (
              <li key={s.title}>
                <span className={styles.stepNum} aria-hidden="true">{i + 1}</span>
                <div>
                  <p className={styles.stepTitle}>{s.title}</p>
                  <p className={styles.stepText}>{s.text}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {/* ---- Actions ---- */}
      <div className={styles.actions}>
        {viewBooking}
        {returnHome}
      </div>
    </div>
  );

  if (embedded) return content;
  return <div className={styles.page}>{content}</div>;
}
