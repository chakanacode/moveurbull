"use client";
import styles from "./TrustBadges.module.css";
import ReviewCarousel from "./ReviewCarousel";

// Slim warm-white trust strip directly beneath the hero — replaces the
// previous oversized gold 3-zone bar (rating / Instant Book Now button /
// two links) per the premium-redesign brief's explicit instruction to
// remove that design entirely ("looks cluttered and unprofessional").
// Booking now lives in the sticky nav (SiteNav) and the hero's own CTA;
// "See How It Works" lives in the hero; "Leave Us a Review" lives in the
// dedicated reviews section and footer — so this strip just states facts,
// four of them, separated by thin dividers: rating+review count (via
// ReviewCarousel's existing `flatRating` mode, unchanged), the hourly
// rate, and the labor-only claim. Gold is restricted to the star glyphs
// (ReviewCarousel's own styling) and the dollar icon accent below.
export default function TrustBadges() {
  return (
    <section className={styles.strip} aria-label="Trust indicators">
      <div className={styles.inner}>
        <div className={styles.item}>
          <ReviewCarousel dark showCards={false} showCta={false} flatRating />
        </div>

        <span className={styles.divider} aria-hidden="true" />

        <div className={styles.item}>
          <span className={styles.itemIcon} aria-hidden="true">💵</span>
          <span className={styles.itemText}>$55 / mover / hr</span>
        </div>

        <span className={styles.divider} aria-hidden="true" />

        <div className={styles.item}>
          <span className={styles.itemIcon} aria-hidden="true">📦</span>
          <span className={styles.itemText}>Professional moving labor</span>
        </div>
      </div>
    </section>
  );
}
