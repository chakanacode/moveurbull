"use client";
import { useState } from "react";
import styles from "./PricingEstimator.module.css";

// Same option sets and formula as BookingForm.jsx (movers 1-4, hours 2-5,
// movers * hours * $55) — kept identical on purpose so whatever a visitor
// picks here is a selection BookingForm can represent exactly when handed
// off via its initialMovers/initialHours props, and the price never
// disagrees between the two.
const MOVER_OPTIONS = [1, 2, 3, 4];
const HOUR_OPTIONS = [2, 3, 4, 5];
const RATE = 55;

export default function PricingEstimator({ onBookCrew }) {
  const [movers, setMovers] = useState(2);
  const [hours, setHours] = useState(2);

  const total = movers * hours * RATE;

  return (
    <div className={styles.card}>
      <div className={styles.cardHeader}>
        <span className={styles.cardHeaderIcon} aria-hidden="true">🧮</span>
        <div>
          <h3 className={styles.cardHeaderTitle}>Instant Price Estimate</h3>
          <p className={styles.cardHeaderSub}>Pick your crew size and duration to see your price.</p>
        </div>
      </div>

      <div className={styles.cardBody}>
        <div className={styles.controls}>
          <div className={styles.field}>
            <span className={styles.fieldLabel}>Crew Size</span>
            <div className={styles.pillRow}>
              {MOVER_OPTIONS.map((n) => (
                <button
                  key={n}
                  type="button"
                  className={`${styles.pill} ${movers === n ? styles.pillActive : ""}`}
                  onClick={() => setMovers(n)}
                  aria-pressed={movers === n}
                >
                  {n}
                </button>
              ))}
            </div>
            <span className={styles.fieldHint}>{movers} mover{movers === 1 ? "" : "s"}</span>
          </div>

          <div className={styles.field}>
            <span className={styles.fieldLabel}>Estimated Duration</span>
            <div className={styles.pillRow}>
              {HOUR_OPTIONS.map((h) => (
                <button
                  key={h}
                  type="button"
                  className={`${styles.pill} ${hours === h ? styles.pillActive : ""}`}
                  onClick={() => setHours(h)}
                  aria-pressed={hours === h}
                >
                  {h}
                </button>
              ))}
            </div>
            <span className={styles.fieldHint}>{hours} hour{hours === 1 ? "" : "s"} &middot; 2-hour minimum applies</span>
          </div>
        </div>

        <div className={styles.summary}>
          <div className={styles.summaryRow}>
            <span>Price per mover</span>
            <span>${RATE}/hr</span>
          </div>
          <div className={styles.summaryRow}>
            <span>Crew size</span>
            <span>{movers} mover{movers === 1 ? "" : "s"}</span>
          </div>
          <div className={styles.summaryRow}>
            <span>Estimated duration</span>
            <span>{hours} hour{hours === 1 ? "" : "s"}</span>
          </div>
        </div>

        <div className={styles.totalBox}>
          <span className={styles.totalLabel}>Estimated Total</span>
          <span className={styles.totalValue}>${total}</span>
        </div>

        <button type="button" className={styles.bookBtn} onClick={() => onBookCrew(movers, hours)}>
          Book This Crew
        </button>

        <p className={styles.disclaimer}>
          This is an estimate, not a fixed-price quote. Final billing is based on the actual recorded job duration,
          rounded up to the nearest 15 minutes, subject to a 2-hour minimum.
        </p>
      </div>
    </div>
  );
}
