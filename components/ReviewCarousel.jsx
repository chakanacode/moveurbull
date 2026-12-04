"use client";
import { useState, useEffect, useRef, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import styles from "./ReviewCarousel.module.css";

// Interleaves Google/Thumbtack reviews (google, thumbtack, google, thumbtack...)
// so neither source visually dominates a run of consecutive cards. Does NOT
// cycle the shorter list to pad out a matching count — once the shorter
// source runs out the rest just continue in order, no review duplicated to
// force alternation.
function interleaveBySource(list) {
  const google = list.filter((r) => !r.is_thumbtack);
  const thumbtack = list.filter((r) => r.is_thumbtack);
  const result = [];
  const max = Math.max(google.length, thumbtack.length);
  for (let i = 0; i < max; i++) {
    if (i < google.length) result.push(google[i]);
    if (i < thumbtack.length) result.push(thumbtack[i]);
  }
  return result;
}

// rating defaults to 5 for rows that predate the `rating` column (manually
// added Thumbtack reviews, the hardcoded fallback list below) — matches the
// old hardcoded "★★★★★" display those always got anyway.
function computeSummary(list) {
  const bySource = (isThumbtack) => list.filter((r) => Boolean(r.is_thumbtack) === isThumbtack);
  const stats = (arr) => ({
    count: arr.length,
    avg: arr.length ? arr.reduce((sum, r) => sum + (r.rating || 5), 0) / arr.length : 0,
  });
  return { google: stats(bySource(false)), thumbtack: stats(bySource(true)) };
}

// The one combined "5.0 / 29 reviews" figure the aggregate rating panel
// leads with — a real weighted average across EVERY review (both sources
// together), computed the same honest way as computeSummary's per-source
// stats above, never a separate/invented number.
function computeOverall(list) {
  if (!list.length) return null;
  const avg = list.reduce((sum, r) => sum + (r.rating || 5), 0) / list.length;
  return { avg, count: list.length };
}

// The review box's own MINIMUM height floor (not a pagination target
// anymore — see MAX_ROWS_PER_PAGE/groupRowsIntoPages below for how pages
// are actually built) — just keeps a page with only a line or two of
// review text from reading as oddly short. Two values, not one: at a
// narrow (mobile) container width every row — even a short review —
// already needs several wrapped lines, so the floor can afford to be
// shorter there. MOBILE_TRACK_WIDTH is the point below which the real
// track width (see trackWidth below) switches to the smaller floor, picked
// from where ReviewCarousel.module.css's own max-width:640px breakpoint
// actually lands once the hero's side padding and the arrow buttons are
// accounted for.
const PAGE_HEIGHT = 460;
const PAGE_HEIGHT_NARROW = 300;
const MOBILE_TRACK_WIDTH = 420;
// The hero's own showcase strip (see ReviewCarousel.jsx's `showcase`
// prop/ShowcaseCard component) — 3 reviews side by side, each excerpt
// clamped short (see .showcaseQuote's own comment), so this floor is
// sized for one short row of cards, not PAGE_HEIGHT's budget for 3
// FULL-text reviews stacked vertically.
const SHOWCASE_HEIGHT = 118;
// Pages used to be built by measuring each row's real rendered height (a
// hidden off-screen copy of the whole list, read back via offsetHeight)
// and packing rows in until the running total would exceed a height
// budget — which kept the review BOX itself from ever overflowing a fixed
// size, back when it was stretched to fill a fixed/reserved height. Now
// that the box is deliberately compact instead (content-driven height,
// anchored to the bottom — see .listContainerFill's own comment), there's
// no fixed box left to overflow, and packing by height instead of count
// was actively counterproductive: a review's wrapped-text height could
// trigger a page break before this count was reached, scattering what
// should've been one full page of 3 into an uneven page of 2 and another
// of just 1 (confirmed live, reported as "one tab has only 1 and one has
// only 2, combine those 2") — count-based chunking below always fills
// every page but the last, and a rebalance pass (see its own comment)
// tops that last one back up too whenever it can.
const MAX_ROWS_PER_PAGE = 3;
// A review this long (Ryan C's real one, which prompted this, runs
// ~1090 characters) reads as its own event on the page — squeezed in
// alongside 1-2 short reviews it towered over them and made that whole
// page look lopsided (confirmed live, reported as "have ryan's long
// review be solo"). Reviews under this still group normally — this is
// deliberately a high bar (well above the 200-400 range plenty of
// reviews land in), catching only the genuinely exceptional ones.
const SOLO_REVIEW_LENGTH = 500;
const textLength = (r) => (r.text || "").length;

// The hero's own showcase (see ReviewCarousel.jsx's `showcase` prop)
// only pulls from reviews whose text is naturally this short already —
// per feedback wanting "short" reviews there specifically, "around
// 10-20 words", and explicitly NOT truncated/cut-off mid-sentence to get
// them there. A small buffer either side of that literal 10-20 (8-22)
// widens the pool enough to matter (7 reviews in range at a strict
// 10-20 in this project's own live data vs 9 at 8-22, the difference
// between one 3-review showcase page ending short and all 3 pages
// landing even) without drifting toward anything a visitor would call
// "long".
const SHOWCASE_MIN_WORDS = 8;
const SHOWCASE_MAX_WORDS = 22;
// The dedicated reviews section's own cap (see ReviewCarousel.jsx's
// `grid` prop) — that section's grid shows full, untruncated text with
// no pagination, so an uncapped "every non-short review" could run to
// 20+ long cards stacked down the homepage. "See All Reviews" there
// (see Homepage.jsx) exists specifically so this cap doesn't need to be
// the only way to read the rest.
const GRID_MAX = 9;
// Showcase shows as many cards side by side as fit (2–5), each at least
// this wide.
const SHOWCASE_MIN_CARD = 290;
const SHOWCASE_GAP = 16;
const showcasePerPage = (width) =>
  width > 0
    ? Math.max(2, Math.min(5, Math.floor((width + SHOWCASE_GAP) / (SHOWCASE_MIN_CARD + SHOWCASE_GAP))))
    : 3;

// Plain chunking for the showcase; a short last page is topped up from the
// start of the list so every page shows the same number of cards.
function chunkShowcase(list, n) {
  if (list.length <= n) return [list];
  const pages = [];
  for (let i = 0; i < list.length; i += n) {
    const page = list.slice(i, i + n);
    for (let k = 0; page.length < n; k++) page.push(list[k]);
    pages.push(page);
  }
  return pages;
}

const wordCount = (text) => (text || "").trim().split(/\s+/).filter(Boolean).length;
const isShortReview = (r) => {
  const words = wordCount(r.text);
  return words >= SHOWCASE_MIN_WORDS && words <= SHOWCASE_MAX_WORDS;
};

// Chunks reviews into pages of up to MAX_ROWS_PER_PAGE, in order, with
// two refinements on top of plain chunking:
//
// 1. A review at/over SOLO_REVIEW_LENGTH always gets its own page,
//    breaking whatever group was in progress before it and starting a
//    fresh one after — it never shares a page with anything else. This
//    can leave whatever was accumulated right before the break stranded
//    as its own small page too, wherever in the list that lands (a short
//    review that simply happened to be mid-accumulation when a solo
//    break hit) — same underlying sparseness refinement 2 below already
//    exists to fix, just with an extra way to trigger it besides simply
//    running out of reviews at the very end.
//
// 2. Any page that ends up short (fewer than MAX_ROWS_PER_PAGE, and not
//    itself one of those solo-long pages — those are exempt, never
//    topped up or raided, see isSoloPage below) gets rescued: a lone
//    short review (or two) left dangling on its own reads as visibly
//    sparser than a page that happens to hold one long (but not
//    SOLO-long) review instead — one long review's own height already
//    makes a page of 2 look reasonably full, where 2 short ones together
//    leave real empty space above them (see .listContainerFill's own
//    comment on why that space shows as plain hero background, not
//    padding inside the box — it's still a visible gap either way). So:
//    repeatedly find a page that started out FULL (and so can afford to
//    lose a companion) with the single longest review in it, and move
//    its SHORTEST companion over to the sparse page instead, until that
//    page is full or no full page has anything left to spare.
//    Deliberately computed from a snapshot of which pages started sparse
//    vs. full, taken ONCE before any donations happen, rather than
//    re-checking current lengths after each one — re-checking let an
//    already-rescued (or never-sparse) page get raided a second time by
//    a LATER page's turn, after its own turn had already passed, leaving
//    IT stuck sparse with nothing left to rescue it in turn (confirmed
//    live — a short review in a perfectly fine page of 3 ended up alone
//    after its page got drained twice over).
function groupRowsIntoPages(reviews) {
  const pages = [];
  let current = [];
  for (const review of reviews) {
    if (textLength(review) >= SOLO_REVIEW_LENGTH) {
      if (current.length) pages.push(current);
      pages.push([review]);
      current = [];
      continue;
    }
    current.push(review);
    if (current.length >= MAX_ROWS_PER_PAGE) {
      pages.push(current);
      current = [];
    }
  }
  if (current.length) pages.push(current);
  if (!pages.length) return [[]];

  const isSoloPage = (p) => p.length === 1 && textLength(p[0]) >= SOLO_REVIEW_LENGTH;
  // Captured BEFORE any donations happen, and never recomputed — fixes a
  // cascade bug the first version of this had: processing page-by-page
  // and re-scanning CURRENT lengths after each donation let an
  // already-fixed (or never-sparse) page get raided again by a LATER
  // page's turn, after its own turn had already passed, leaving it stuck
  // sparse at the end with nothing left to rescue IT (confirmed live — a
  // short review that started in a perfectly fine page of 3 ended up
  // alone after its page got drained twice over, once to rescue an
  // earlier page and once more for a later one). With a fixed snapshot:
  // only pages that were ACTUALLY sparse from the start ever receive, and
  // only pages that STARTED at a full MAX_ROWS_PER_PAGE (excluded from
  // needsRescue, so also never a recipient) are ever eligible to donate —
  // each such page can donate at most once, since donating drops it to
  // MAX_ROWS_PER_PAGE-1, which no longer meets a donor's own
  // >= MAX_ROWS_PER_PAGE bar.
  const needsRescue = pages.filter((p) => !isSoloPage(p) && p.length < MAX_ROWS_PER_PAGE);

  for (const page of needsRescue) {
    while (page.length < MAX_ROWS_PER_PAGE) {
      let donorIndex = -1;
      let donorLongest = -1;
      for (let i = 0; i < pages.length; i++) {
        const candidate = pages[i];
        if (candidate === page) continue;
        if (needsRescue.includes(candidate)) continue; // never rob a page that itself needs rescuing
        if (candidate.length < MAX_ROWS_PER_PAGE) continue; // only an originally-full page has one to spare
        const longest = Math.max(...candidate.map(textLength));
        if (longest > donorLongest) {
          donorLongest = longest;
          donorIndex = i;
        }
      }
      if (donorIndex === -1) break; // no eligible donor left anywhere
      const donorPage = pages[donorIndex];
      let shortestIndex = 0;
      for (let i = 1; i < donorPage.length; i++) {
        if (textLength(donorPage[i]) < textLength(donorPage[shortestIndex])) shortestIndex = i;
      }
      const [borrowed] = donorPage.splice(shortestIndex, 1);
      page.push(borrowed);
    }
  }

  return pages;
}

function Stars({ value, variant = "card" }) {
  const full = Math.max(0, Math.min(5, Math.round(value)));
  const starClass = {
    rating: styles.ratingStars,
    flatRating: styles.ratingStarsFlat,
    card: styles.reviewStars,
    showcase: styles.showcaseStars,
  }[variant];
  return (
    <span className={starClass} aria-hidden="true">
      {"★".repeat(full)}
      {"☆".repeat(5 - full)}
    </span>
  );
}

function SourceLogo({ r, className }) {
  return (
    <img
      src={r.is_thumbtack ? "/thumb555.png" : "/google review logo.webp"}
      alt={r.is_thumbtack ? "Thumbtack" : "Google"}
      className={className}
    />
  );
}

// One row per review: a narrow left column with the name above the stars
// (see .reviewHead in ReviewCarousel.module.css), and the full review text
// to its right — no per-review card/box. Same two-column shape for every
// row regardless of length, so an unusually long review just gets more
// lines in that same right-hand column rather than a different layout.
function ReviewRow({ r }) {
  const text = r.text || "";
  return (
    <div className={styles.reviewRow}>
      <div className={styles.reviewHead}>
        <span className={styles.reviewName}>{r.author_name || "Happy Customer"}</span>
        <Stars value={r.rating || 5} />
      </div>
      <p className={styles.reviewText}>&ldquo;{text}&rdquo;</p>
    </div>
  );
}

// The hero's own review showcase (see Homepage.jsx and ReviewCarousel.jsx's
// own `showcase` prop) — one of 3 cards shown side by side, per feedback
// wanting multiple reviews visible at once instead of one large one (an
// earlier single-review "spotlight" card this replaced). Stars on top,
// the excerpt itself in the middle, the name underneath — not a reuse of
// ReviewRow's wide name-column-beside-full-text shape, which has no
// sensible way to sit 3-across in a compact strip. No truncation here —
// `showcase` mode only ever hands this component reviews isShortReview
// already confirmed are naturally short (see its own comment), so the
// full `text` always fits; .showcaseQuote's own line-clamp is a defensive
// floor against pathological input (one long word with no spaces, etc.),
// not a design feature doing real work in normal operation the way it
// used to when this showed ANY review truncated to fit.
// `popHidden` keeps the card invisible until the homepage intro reveals
// it; it then pops in, staggered by `index` (see .showcasePopHidden).
function ShowcaseCard({ r, index = 0, popHidden = false }) {
  const text = r.text || "";
  return (
    <div
      className={`${styles.showcaseCard} ${popHidden ? styles.showcasePopHidden : ""}`}
      style={{ "--pop-i": index }}
    >
      <p className={styles.showcaseQuote}>&ldquo;{text}&rdquo;</p>
      {/* Name and stars share the footer row (per request) */}
      <div className={styles.showcaseFooter}>
        <span className={styles.showcaseName}>{r.author_name || "Happy Customer"}</span>
        <Stars value={r.rating || 5} variant="showcase" />
      </div>
    </div>
  );
}

// The dedicated reviews section's own grid card (see Homepage.jsx and
// ReviewCarousel.jsx's own `grid` prop) — an independent bordered/
// shadowed card (not ReviewRow's divided-row-in-a-list shape, which
// assumes a single stacked column, not a multi-column grid), full
// review text always shown (never clamped/truncated the way
// ShowcaseCard's defensive floor can, since this section's whole point
// is the FULL text) — stars, then the quote, then the name, matching
// ShowcaseCard's own top-to-bottom order for a consistent look between
// this project's two review layouts.
function GridReviewCard({ r }) {
  const text = r.text || "";
  return (
    <div className={styles.gridCard}>
      <Stars value={r.rating || 5} variant="showcase" />
      <p className={styles.gridCardQuote}>&ldquo;{text}&rdquo;</p>
      <span className={styles.gridCardName}>{r.author_name || "Happy Customer"}</span>
    </div>
  );
}

// Real customer reviews (not generic placeholder text) — per feedback,
// pulled from the actual current /api/reviews data specifically so the
// fallback state is indistinguishable from the real one both before AND
// after the swap, rather than a generic nameless "Happy Customer" set
// that looked obviously like a placeholder for the moment it was visible.
// A fixed snapshot, not literally live data (this still exists purely to
// render SOMETHING before the real fetch below resolves/if it fails) — a
// mix of short and long, Google and Thumbtack reviews, matching the real
// list's own variety.
const fallbackReviews = [
  { author_name: "Monique T", rating: 5, is_thumbtack: false, text: "Professional, fast, and affordable. Will definitely use them for all my future moves!" },
  { author_name: "Susan G.", rating: 5, is_thumbtack: true, text: "Booked them ~2 hours before I needed them. They responded right away, arrived promptly with all necessary tools, were professional, careful and quick. Would hire them again." },
  { author_name: "Helga L", rating: 5, is_thumbtack: false, text: "Great service!" },
  { author_name: "Shobha M", rating: 5, is_thumbtack: true, text: "They are punctual and reasonably priced" },
  { author_name: "Andrea C", rating: 5, is_thumbtack: false, text: "I was very impressed by the professionalism and rapid response. This team is absolutely the best, they made a very stressful process easy and fast. Strongly recommend." },
  { author_name: "Richard C", rating: 5, is_thumbtack: true, text: "On time very efficient" },
];
// Computed once, at module scope — reused by both the `reviews` and
// `pages` state's own lazy initializers below (see their own comment on
// why both need seeding, not just `reviews`), instead of each
// recomputing interleaveBySource/groupRowsIntoPages on the same fixed
// input independently.
const fallbackInterleaved = interleaveBySource(fallbackReviews);
// The rating panel's own default numbers — NOT computeSummary/computeOverall
// run on the 6-review `fallbackReviews` array above (that would show "5.0
// from 6 reviews" / "3 Google" / "3 Thumbtack" until the real fetch landed,
// a visible step down from the real totals). Hardcoded to match the live
// /api/reviews totals instead (30 reviews — 17 Google, 13 Thumbtack — 5.0
// avg, confirmed via a direct curl of that endpoint), the same way
// `fallbackReviews` itself was swapped from generic placeholder text to
// real customer reviews — this panel should look identical whether it's
// showing the fallback or the fetched data, not just non-empty.
const fallbackSummary = { google: { count: 17, avg: 5 }, thumbtack: { count: 13, avg: 5 } };
const fallbackOverall = { avg: 5, count: 30 };

// `dark` renders this against a dark (forest-green) background instead of
// its usual white/cream section — also reused by TrustBadges (not just a
// dark background there — see its own comment) purely for the padding/gap
// stripping `.sectionDark` does, needed to embed this inline in a compact
// bar rather than its own full section either way. `showRatingPanel`/
// `showCards` let a parent place the aggregate panel and the review list
// in two different spots by mounting this twice with one piece hidden
// each time — each mount fetches /api/reviews independently, same as any
// other duplicate-data-but-different-placement component on this page
// (TrustBadges). `showCta` is independent of `showCards` since the "Leave
// Us a Review" button sits under the rating panel, not the review layout.
// `flatRating` strips the rating panel's own white/gold-bordered box
// (and the per-source Google/Thumbtack breakdown underneath it) down to
// just the bare number/stars/count, for sitting directly on TrustBadges'
// own gold bar instead of the hero's dark green.
// `showcase` is the hero's own left column (under the headline/benefits
// and Instant Book Now button, see Homepage.jsx) — renders ShowcaseCard
// instead of ReviewRow (see that component's own comment), restricted to
// isShortReview's own pool (see its own comment) and paged 3-per-page via
// groupRowsIntoPages, same grouping/rescue logic the default layout uses
// (SOLO_REVIEW_LENGTH never matters here — nothing in the short pool
// comes close to that threshold). `showArrows`/`showDots` both default
// to true and are left at that default for the hero's own showcase mount
// — at 3-per-page, this project's own ~9-review short pool is only 3
// dots, nowhere near the 30 an earlier one-review-per-page "spotlight"
// version of this box would have needed (confirmed live as real visual
// clutter, part of why that version got replaced).
// `grid` is the dedicated reviews section further down the homepage (see
// Homepage.jsx) — the opposite filter from `showcase`: every review
// NOT short enough for that pool (see its own comment), shown in full,
// unpaginated, in a responsive grid via GridReviewCard — this is what
// keeps the two sections from showing the same reviews (per feedback
// asking for exactly that), not a coincidence of different review data.
export default function ReviewCarousel({ dark = false, showRatingPanel = true, showCards = true, showCta = true, showDots = true, showArrows = true, fillHeight = false, flatRating = false, showcase = false, grid = false, popHidden = false } = {}) {
  // Seeded with the fallback reviews from the very first render — not an
  // empty array waiting on the /api/reviews fetch below to resolve. That
  // fetch is usually fast but is still a real network round trip, and an
  // empty initial state meant `showCards && reviews.length > 0` (and
  // `showRatingPanel && overall`) were both false for that whole window,
  // so the rating panel AND the review list were simply absent — not
  // loading, just missing — for a visible beat on every page load
  // (confirmed live, reported as "doesn't show the reviews or boxes" and
  // "I want the site to be showing everything as soon as the site
  // opens"). Lazy initializers (the `() => ...` form, not passing the
  // computed value directly) so this work only happens once, on mount,
  // not every re-render. The real data, once fetched, simply replaces
  // this via the exact same setReviews/setSummary/setOverall calls below
  // — usually quickly enough that a visitor never consciously notices
  // the swap, which reads very differently from content popping in from
  // nothing.
  const [reviews, setReviews] = useState(() => fallbackInterleaved);
  const [summary, setSummary] = useState(() => fallbackSummary);
  const [overall, setOverall] = useState(() => fallbackOverall);
  const [page, setPage] = useState(0);
  // Seeded the same way and for the same reason as `reviews` above — left
  // as the old `[[]]` empty-page placeholder, this stayed empty until the
  // pagination effect further down (which depends on `reviews`) got its
  // first chance to run, which happens AFTER the first paint, not during
  // it — effects never run synchronously within the render they were
  // scheduled from. That gap (reviews already present, but pages not yet
  // computed from them) was enough on its own to leave the review list
  // rendering zero rows for a frame or two even with `reviews` itself
  // already fixed above (confirmed live: the rating panel, which doesn't
  // depend on `pages` at all, appeared instantly once `reviews`/`overall`
  // were seeded, but the review list itself still lagged a beat behind
  // it until this was seeded too).
  const [pages, setPages] = useState(() =>
    showcase
      ? chunkShowcase(fallbackInterleaved.filter(isShortReview), 3)
      : groupRowsIntoPages(fallbackInterleaved)
  );
  const [trackWidth, setTrackWidth] = useState(0);
  const viewportRef = useRef(null);
  const viewportObserverRef = useRef(null);

  useEffect(() => {
    const fetchReviews = async () => {
      let list = fallbackReviews;
      try {
        const res = await fetch("/api/reviews");
        const data = await res.json();
        if (data.success && data.reviews?.length > 0) list = data.reviews;
      } catch (err) {
        // keep fallback
      }
      setReviews(interleaveBySource(list));
      setSummary(computeSummary(list));
      setOverall(computeOverall(list));
    };
    fetchReviews();
  }, []);

  // Tracks the real list's own width — how much each review's text wraps
  // (and therefore how tall its row is) depends on it, so the hidden
  // measurer below has to be given the exact same width to measure
  // anything meaningful. A callback ref, not a `useEffect(..., [])`: the
  // viewport div only exists once `reviews` has loaded (see the
  // `showCards && reviews.length > 0` gate below), so an effect tied to
  // mount-time would already have run and found `viewportRef.current`
  // still null, before that div ever existed.
  const setViewportRef = useCallback((el) => {
    viewportRef.current = el;
    if (viewportObserverRef.current) {
      viewportObserverRef.current.disconnect();
      viewportObserverRef.current = null;
    }
    if (el && typeof ResizeObserver !== "undefined") {
      const observer = new ResizeObserver((entries) => {
        const width = entries[0]?.contentRect.width;
        if (width) setTrackWidth(Math.round(width));
      });
      observer.observe(el);
      viewportObserverRef.current = observer;
    }
  }, []);

  // Pagination itself (see MAX_ROWS_PER_PAGE/groupRowsIntoPages' own
  // comment for why this is pure count-based chunking now, no measuring
  // involved) — just re-chunks whenever the review list itself (or, for
  // showcase mode, the SHORT subset of it — see isShortReview's own
  // comment) changes, e.g. the real /api/reviews data replacing the
  // smaller fallback list.
  const perPage = showcase ? showcasePerPage(trackWidth) : 0;
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPages(
      showcase
        ? chunkShowcase(reviews.filter(isShortReview), perPage)
        : groupRowsIntoPages(reviews)
    );
    setPage(0);
  }, [reviews, showcase, perPage]);

  const pageHeight = showcase
    ? SHOWCASE_HEIGHT
    : trackWidth > 0 && trackWidth < MOBILE_TRACK_WIDTH ? PAGE_HEIGHT_NARROW : PAGE_HEIGHT;

  const pageCount = Math.max(1, pages.length);
  const currentPage = pages[page % pageCount] ?? [];

  // `grid` mode's own review set — every review NOT short enough for
  // `showcase`'s own pool (see isShortReview's own comment), capped and
  // shown in full, all at once, no pagination at all (unlike every other
  // mode this component has) — GRID_MAX just keeps the dedicated section
  // from listing every long review this project has ever collected on
  // the homepage itself; "See All Reviews" (see Homepage.jsx) is the
  // actual place for the rest.
  const gridReviews = grid ? reviews.filter((r) => !isShortReview(r)).slice(0, GRID_MAX) : [];

  // Clamp page back in range whenever the data (and therefore pageCount)
  // changes — e.g. right after the real /api/reviews data replaces the
  // smaller fallback list on first load.
  useEffect(() => {
    setPage((p) => Math.min(p, pageCount - 1));
  }, [pageCount]);

  // Arrows wrap (left from the first page goes to the last, right from the
  // last wraps to the first) rather than disabling at either end.
  const goToPage = (next) => {
    setPage(((next % pageCount) + pageCount) % pageCount);
  };
  const handleKeyDown = (e) => {
    if (e.key === "ArrowRight") { e.preventDefault(); goToPage(page + 1); }
    if (e.key === "ArrowLeft") { e.preventDefault(); goToPage(page - 1); }
  };

  // Auto-advances to the next page every 5s. A timeout re-armed on every
  // page change (not a single setInterval) — that's what makes a manual
  // click/arrow-key navigation naturally get its own full 5s before the
  // next auto-advance too, instead of the auto-advance landing awkwardly
  // soon after. Paused while the carousel is hovered or has keyboard
  // focus, so a visitor actively reading a longer review doesn't have it
  // pulled out from under them mid-sentence.
  const [autoplayPaused, setAutoplayPaused] = useState(false);
  useEffect(() => {
    // grid mode never renders the paginated carousel this drives (see its
    // own comment) — nothing for it to do there.
    // popHidden: the cards haven't popped in yet (homepage intro) — the
    // first page gets its full 5s once they're actually visible.
    if (grid || !showCards || pageCount <= 1 || autoplayPaused || popHidden) return;
    const timer = setTimeout(() => goToPage(page + 1), 5000);
    return () => clearTimeout(timer);
  }, [page, pageCount, showCards, autoplayPaused, grid, popHidden]);

  return (
    <section className={`${styles.section} ${dark ? styles.sectionDark : ""} ${fillHeight ? styles.sectionFill : ""}`}>
      {/* Eyebrow/heading/subtitle dropped in the `dark` (hero-embedded)
          variant — "Customer Experiences" / "Don't Just Take Our Word for
          It." read as a redundant section intro once this content moved up
          into the hero, right under its own "Moving? / We'll Handle the
          Bull" headline — and in `grid` mode, where Homepage.jsx owns its
          own "What Our Customers Are Saying" heading/eyebrow outside this
          component entirely instead (that section's own copy, not this
          one's). Still shown for a plain non-dark, non-grid render, if
          this is ever used standalone again. */}
      {!dark && !grid && (
        <div className={styles.header}>
          <span className={styles.eyebrow}>Customer Experiences</span>
          <h2 className={styles.heading}>Don&apos;t Just Take Our Word for It.</h2>
          <p className={styles.subtitle}>Real customers. Real moves. Real experiences.</p>
        </div>
      )}

      {/* Replaces the old two oversized Google/Thumbtack cards flanking the
          heading with one compact panel — the overall figure is a real
          weighted average across every review (both sources combined via
          computeOverall above), and the per-source counts underneath are
          the same computeSummary numbers the old cards showed, just
          presented as a small tasteful breakdown instead of two large
          competing boxes. */}
      {showRatingPanel && overall && (
        <div className={`${styles.ratingPanel} ${flatRating ? styles.ratingPanelFlat : ""}`}>
          <div className={styles.ratingMain}>
            <span className={`${styles.ratingNumber} ${flatRating ? styles.ratingNumberFlat : ""}`}>{overall.avg.toFixed(1)}</span>
            <div className={styles.ratingStarsCol}>
              <Stars value={overall.avg} variant={flatRating ? "flatRating" : "rating"} />
              <span className={`${styles.ratingCount} ${flatRating ? styles.ratingCountFlat : ""}`}>from {overall.count} reviews</span>
            </div>
          </div>

          {/* The per-source Google/Thumbtack breakdown is dropped entirely
              in flatRating mode — TrustBadges' own gold bar only has a
              slim bar's worth of height for this, not a whole panel's
              worth of room. */}
          {!flatRating && summary && (summary.google.count > 0 || summary.thumbtack.count > 0) && (
            <>
              <div className={styles.ratingDivider} aria-hidden="true" />
              <div className={styles.ratingBreakdown}>
                {summary.google.count > 0 && (
                  <div className={styles.ratingSource}>
                    <img src="/google review logo.webp" alt="Google" className={styles.ratingSourceLogo} />
                    <span className={styles.ratingSourceText}>{summary.google.count} reviews</span>
                  </div>
                )}
                {summary.thumbtack.count > 0 && (
                  <div className={styles.ratingSource}>
                    <img src="/thumb555.png" alt="Thumbtack" className={styles.ratingSourceLogo} />
                    <span className={styles.ratingSourceText}>{summary.thumbtack.count} reviews</span>
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      )}

      {/* grid mode's whole point is showing MORE than one page's worth at
          once, in full, with nothing to page THROUGH — none of the
          carousel machinery below (testimonialWrap/arrows/viewport/dots,
          all built around showing exactly one page at a time) applies,
          so this is its own plain unpaginated block instead of yet
          another conditional woven through that one. */}
      {grid && showCards && gridReviews.length > 0 && (
        <div className={styles.reviewGrid}>
          {gridReviews.map((r, i) => (
            <GridReviewCard key={r.id ?? r.google_review_id ?? i} r={r} />
          ))}
        </div>
      )}

      {!grid && showCards && reviews.length > 0 && (
        <>
          <div
            className={`${styles.testimonialWrap} ${fillHeight ? styles.testimonialWrapFill : ""}`}
            onKeyDown={handleKeyDown}
            onMouseEnter={() => setAutoplayPaused(true)}
            onMouseLeave={() => setAutoplayPaused(false)}
            onFocus={() => setAutoplayPaused(true)}
            onBlur={() => setAutoplayPaused(false)}
          >
            {showArrows && (
              <button type="button" aria-label="Previous reviews" className={styles.arrow} onClick={() => goToPage(page - 1)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M15 18l-6-6 6-6" />
                </svg>
              </button>
            )}

            {/* The whole list fades/slides as ONE unit keyed on `page` —
                every visible row changes together on navigation, never
                independently. minHeight:pageHeight is a reasonable visual
                floor for the standalone (non-hero) rendering of this
                component — NOT applied in fillHeight mode: that inline
                px floor doesn't just set the box's STRETCHED size (which
                .testimonialViewportFill's own height:100% already governs
                there) — it also feeds into the flex row's hypothetical/
                natural-size calculation one level up (Homepage.module.css's
                .heroInner, align-items:stretch), unconditionally forcing
                this whole column at least 460px tall there regardless of
                how short the actual review content is, well past what the
                bull+rating-panel column on the other side needs (confirmed
                live, reported as too much dead space pushing the gold CTA
                strip below the fold on common screen heights). */}
            <div
              className={`${styles.testimonialViewport} ${fillHeight ? styles.testimonialViewportFill : ""} ${showcase ? styles.showcaseViewport : ""}`}
              // Showcase: a FIXED height from CSS (.showcaseViewport), not a
              // min-height floor — the hero must never resize as pages change.
              style={showcase ? { "--sc-per": perPage } : fillHeight ? undefined : { minHeight: pageHeight }}
              ref={setViewportRef}
              tabIndex={0}
              role="region"
              aria-label="Customer reviews"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={page}
                  className={`${styles.listContainer} ${fillHeight ? styles.listContainerFill : ""} ${showcase ? styles.showcaseRow : ""}`}
                  // No minHeight here at all in fillHeight mode — the
                  // mobile-vs-desktop distinction (compact content-driven
                  // height on desktop, a firm minimum floor on narrow/
                  // stacked mobile — see .listContainerFill's own comment)
                  // used to be decided here via a `canFillHeight` state set
                  // from a matchMedia useEffect, but effects only run AFTER
                  // the first paint — on every load there was a real frame
                  // (or more) where that state was still its default
                  // `false` even on desktop, forcing this minHeight floor
                  // on briefly before the effect corrected it (confirmed
                  // live, reported as the box flashing "huge" then
                  // shrinking back down). A plain CSS media query has no
                  // such gap — the browser applies it from the very first
                  // frame — so the mobile floor now lives entirely in
                  // .listContainerFill's own @media block instead.
                  style={fillHeight || showcase ? undefined : { minHeight: pageHeight }}
                  // Showcase pages crossfade in place (opacity only) — no
                  // sideways slide, nothing that moves or resizes.
                  initial={showcase ? { opacity: 0 } : { opacity: 0, x: 16 }}
                  animate={showcase ? { opacity: 1 } : { opacity: 1, x: 0 }}
                  exit={showcase ? { opacity: 0 } : { opacity: 0, x: -16 }}
                  transition={{ duration: showcase ? 0.35 : 0.3, ease: [0.22, 1, 0.36, 1] }}
                >
                  {currentPage.map((r, i) =>
                    showcase ? (
                      <ShowcaseCard key={r.id ?? r.google_review_id ?? i} r={r} index={i} popHidden={popHidden} />
                    ) : (
                      <ReviewRow key={r.id ?? r.google_review_id ?? i} r={r} />
                    )
                  )}
                </motion.div>
              </AnimatePresence>
            </div>

            {showArrows && (
              <button type="button" aria-label="Next reviews" className={styles.arrow} onClick={() => goToPage(page + 1)}>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 18l6-6-6-6" />
                </svg>
              </button>
            )}
          </div>

          {showDots && pageCount > 1 && (
            <div className={styles.dots} role="tablist" aria-label="Review pages">
              {Array.from({ length: pageCount }).map((_, i) => (
                <button
                  key={i}
                  type="button"
                  role="tab"
                  aria-selected={i === page}
                  aria-label={`Go to review page ${i + 1} of ${pageCount}`}
                  className={`${styles.dot} ${dark ? styles.dotDark : ""} ${i === page ? styles.dotActive : ""}`}
                  onClick={() => goToPage(i)}
                />
              ))}
            </div>
          )}
        </>
      )}

      {showCta && (
        <div className={`${styles.ctaRow} ${dark ? styles.ctaRowDark : ""}`}>
          <a
            href="https://maps.app.goo.gl/e4LzyDw4tCuxwBVi7"
            target="_blank"
            rel="noopener noreferrer"
            className={styles.leaveReviewBtn}
          >
            Leave Us a Review
          </a>
        </div>
      )}
    </section>
  );
}
