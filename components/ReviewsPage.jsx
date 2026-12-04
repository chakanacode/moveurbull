"use client";
// Full reviews page (/reviews): every review from Supabase (/api/reviews),
// overall + per-source rating, filter by source, and links out to the
// Google and Thumbtack profiles.
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import styles from "./ReviewsPage.module.css";
import { GOOGLE_REVIEWS_URL, GOOGLE_WRITE_REVIEW_URL, THUMBTACK_URL } from "@/lib/reviewLinks";

const FILTERS = [
  { id: "all", label: "All" },
  { id: "google", label: "Google" },
  { id: "thumbtack", label: "Thumbtack" },
];

const rating = (r) => r.rating || 5;
const avgOf = (list) => (list.length ? list.reduce((s, r) => s + rating(r), 0) / list.length : 0);
const dateOf = (r) => r.review_date || r.created_at || null;

function Stars({ value, className }) {
  const full = Math.max(0, Math.min(5, Math.round(value)));
  return (
    <span className={className} aria-label={`${full} out of 5 stars`}>
      {"★".repeat(full)}
      <span className={styles.starsOff}>{"★".repeat(5 - full)}</span>
    </span>
  );
}

function formatDate(d) {
  if (!d) return "";
  const date = new Date(d);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-US", { month: "short", year: "numeric" });
}

export default function ReviewsPage() {
  const [reviews, setReviews] = useState(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    let cancelled = false;
    fetch("/api/reviews")
      .then((res) => res.json())
      .then((data) => {
        if (cancelled) return;
        if (data.success) setReviews(data.reviews || []);
        else setFailed(true);
      })
      .catch(() => !cancelled && setFailed(true));
    return () => {
      cancelled = true;
    };
  }, []);

  const stats = useMemo(() => {
    const list = reviews || [];
    const google = list.filter((r) => !r.is_thumbtack);
    const thumbtack = list.filter((r) => r.is_thumbtack);
    return {
      all: { count: list.length, avg: avgOf(list) },
      google: { count: google.length, avg: avgOf(google) },
      thumbtack: { count: thumbtack.length, avg: avgOf(thumbtack) },
    };
  }, [reviews]);

  const shown = useMemo(() => {
    const list = (reviews || []).filter((r) =>
      filter === "all" ? true : filter === "thumbtack" ? r.is_thumbtack : !r.is_thumbtack
    );
    // Newest first; undated rows keep their API order at the end.
    return [...list].sort((a, b) => {
      const da = dateOf(a) ? new Date(dateOf(a)).getTime() : 0;
      const db = dateOf(b) ? new Date(dateOf(b)).getTime() : 0;
      return db - da;
    });
  }, [reviews, filter]);

  return (
    <main className={styles.page}>
      <div className={styles.container}>
        <Link href="/" className={styles.backLink}>← Back to MoveUrBull</Link>

        <header className={styles.hero}>
          <h1 className={styles.title}>What Our Clients Say</h1>
          <p className={styles.subtitle}>Every review from Google and Thumbtack, all in one place.</p>

          <div className={styles.overall}>
            <span className={styles.overallNum}>{reviews ? stats.all.avg.toFixed(1) : "5.0"}</span>
            <div>
              <Stars value={reviews ? stats.all.avg : 5} className={styles.overallStars} />
              <span className={styles.overallCount}>
                {reviews ? `${stats.all.count} verified reviews` : "Loading reviews…"}
              </span>
            </div>
          </div>
        </header>

        <section className={styles.sources} aria-label="Review platforms">
          <div className={styles.sourceCard}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/google review logo.webp" alt="Google" className={styles.sourceLogo} />
            <div className={styles.sourceInfo}>
              <span className={styles.sourceName}>Google Reviews</span>
              <span className={styles.sourceMeta}>
                <Stars value={stats.google.avg || 5} className={styles.sourceStars} />{" "}
                {reviews ? `${stats.google.avg.toFixed(1)} · ${stats.google.count} reviews` : ""}
              </span>
            </div>
            <div className={styles.sourceBtns}>
              <a href={GOOGLE_REVIEWS_URL} target="_blank" rel="noopener noreferrer" className={styles.btnGhost}>
                See on Google
              </a>
              <a href={GOOGLE_WRITE_REVIEW_URL} target="_blank" rel="noopener noreferrer" className={styles.btnGold}>
                Leave a Review
              </a>
            </div>
          </div>

          <div className={styles.sourceCard}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/thumb555.png" alt="Thumbtack" className={styles.sourceLogo} />
            <div className={styles.sourceInfo}>
              <span className={styles.sourceName}>Thumbtack</span>
              <span className={styles.sourceMeta}>
                <Stars value={stats.thumbtack.avg || 5} className={styles.sourceStars} />{" "}
                {reviews ? `${stats.thumbtack.avg.toFixed(1)} · ${stats.thumbtack.count} reviews` : ""}
              </span>
            </div>
            <div className={styles.sourceBtns}>
              <a href={THUMBTACK_URL} target="_blank" rel="noopener noreferrer" className={styles.btnGold}>
                See on Thumbtack
              </a>
            </div>
          </div>
        </section>

        <div className={styles.filters} role="tablist" aria-label="Filter reviews by source">
          {FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={filter === f.id}
              className={`${styles.filterBtn} ${filter === f.id ? styles.filterActive : ""}`}
              onClick={() => setFilter(f.id)}
            >
              {f.label}
              {reviews && <span className={styles.filterCount}>{stats[f.id].count}</span>}
            </button>
          ))}
        </div>

        {failed && <p className={styles.empty}>Couldn&apos;t load reviews right now — please try again shortly.</p>}
        {!failed && !reviews && <p className={styles.empty}>Loading reviews…</p>}
        {reviews && shown.length === 0 && <p className={styles.empty}>No reviews here yet.</p>}

        {shown.length > 0 && (
          <ul className={styles.grid}>
            {shown.map((r, i) => (
              <li key={r.id ?? r.google_review_id ?? i} className={styles.card}>
                <div className={styles.cardTop}>
                  <Stars value={rating(r)} className={styles.cardStars} />
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={r.is_thumbtack ? "/thumb555.png" : "/google review logo.webp"}
                    alt={r.is_thumbtack ? "Thumbtack review" : "Google review"}
                    className={styles.cardLogo}
                  />
                </div>
                {r.text && <p className={styles.quote}>&ldquo;{r.text}&rdquo;</p>}
                <div className={styles.cardFoot}>
                  <span className={styles.name}>{r.author_name || "Happy Customer"}</span>
                  <span className={styles.date}>{formatDate(dateOf(r))}</span>
                </div>
              </li>
            ))}
          </ul>
        )}

        <div className={styles.cta}>
          <p className={styles.ctaText}>Ready to take the bull out of your move?</p>
          <Link href="/#book" className={styles.btnGold}>Book Your Move</Link>
        </div>
      </div>
    </main>
  );
}
