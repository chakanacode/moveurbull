"use client";
// Overall rating box for the homepage reviews band: "5.0 ★★★★★ 30 reviews"
// on the left; the Google / Thumbtack badges (stacked) and a "See All
// Reviews" pill on the right. The whole box is one link to
// /reviews. `middle` (optional) is an invisible spacer in the centre column
// — the homepage passes a copy of its "What Our Clients Say" label so the
// box leaves exactly that much room for the label (and the BOOK NOW button)
// layered on top of it. Live from /api/reviews (same data as the review
// cards); starts on the same fallback numbers ReviewCarousel uses so it
// never pops in empty.
import { useEffect, useState } from "react";
import Link from "next/link";
import styles from "./RatingBadge.module.css";

const FALLBACK = { avg: 5, count: 30 };

export default function RatingBadge({ className = "", middle = null }) {
  const [stats, setStats] = useState(FALLBACK);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reviews")
      .then((r) => r.json())
      .then((data) => {
        const list = data?.success ? data.reviews || [] : [];
        if (cancelled || !list.length) return;
        const avg = list.reduce((sum, r) => sum + (r.rating || 5), 0) / list.length;
        setStats({ avg, count: list.length });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const full = Math.max(0, Math.min(5, Math.round(stats.avg)));

  return (
    <Link href="/reviews" className={`${styles.card} ${className}`} aria-label={`Rated ${stats.avg.toFixed(1)} out of 5 from ${stats.count} reviews — see all reviews`}>
      <span className={styles.rating}>
        <span className={styles.score}>{stats.avg.toFixed(1)}</span>
        <span className={styles.info}>
          <span className={styles.stars} aria-hidden="true">
            {"★".repeat(full)}
            <span className={styles.starsOff}>{"★".repeat(5 - full)}</span>
          </span>
          <span className={styles.count}>{stats.count} reviews</span>
        </span>
      </span>
      <span className={styles.middle} aria-hidden="true">
        {middle}
      </span>
      <span className={styles.end}>
        <span className={styles.sources}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/google review logo.webp" alt="Google" className={styles.logo} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/thumb555.png" alt="Thumbtack" className={styles.logo} />
        </span>
        <span className={styles.cta}>See All Reviews</span>
      </span>
    </Link>
  );
}
