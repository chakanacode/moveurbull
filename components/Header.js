"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import css from "./Header.module.css";

const iconProps = {
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};
const PhoneIcon = () => (
  <svg {...iconProps}>
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
  </svg>
);
const MailIcon = () => (
  <svg {...iconProps}>
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

const shimmerDuration = 6; // slowed from 3 — a quiet, barely-there sweep instead of constant visible motion
const green = "#123F35";

// The header used to grow (220) then shrink (120) in real DOCUMENT FLOW,
// and the gold bar grew in (0->45) right after it — meaning the header's
// own total height actually changed over the first ~2s of every page load,
// which pushed/pulled the ENTIRE rest of the page up and down with it (the
// "everything shifts and looks choppy" bug). Then fixed by making .bubble a
// fixed FINAL height from frame one — HEADER_FINAL_HEIGHT, matching the
// SETTLED wordmark's own short height, never the taller bulls — so nothing
// below .bubble ever has to reserve extra space for them or move once any
// intro animation finishes. Nothing about this header's own box — or
// anything below it — ever changes size after mount.
//
// The bulls themselves are taller than that settled height (live-measured
// at mid-intro, bull_holding_back's own bottom edge lands ~166px down from
// the box's own top, well past this ~90px/124px window). Two different
// fixes were tried for that and rejected: (1) clipping them to fit inside
// the box (overflow:hidden) — cropped off their legs/hooves entirely,
// looked broken, not what "let the full bull intro play" meant; (2) making
// the box itself permanently taller to fit them — technically uncropped,
// but left a permanent dead gap of empty white space between the settled
// logo and whatever sits below it (nav/gold bar), which is its own visible
// bug once the bulls are gone. The fix that avoids both: the box's own
// LAYOUT height (and its white background) stays at this short constant
// the whole time — never resized, so no page-jump risk — while the bulls
// specifically are allowed to visually bleed PAST the box's own bottom
// edge via overflow:visible on their wrapping layers only (not the box's
// background, which still only paints its own short height). This
// wrapper's own z-index:999 (below) keeps the bleeding bulls painting
// above whatever's underneath for the ~2.6s they're visible; once they
// fade to opacity 0, there's nothing left overflowing and nav/the gold bar
// already sit flush under the settled logo with no gap to begin with.
const HEADER_FINAL_HEIGHT = 90; // .bubble's own constant height on the homepage — matches the settled wordmark, not the taller bulls (see above).
const GOLD_BAR_HEIGHT = 34; // was 45 — the gold bar's own settled height.
const BUBBLE_HEIGHT = HEADER_FINAL_HEIGHT + GOLD_BAR_HEIGHT; // px — .bubble's own constant height on other pages.

// Every fixed px value in this file (font sizes, the 169px-wide BullSide
// containers that keep occupying that width even once the bulls inside
// them have faded to opacity:0, the -68px letter-spacing margins) was
// sized for a desktop viewport, with no narrower-screen handling at all.
// On a phone the whole assembled wordmark is wider than the viewport, and
// since .bubble (below) clips with overflow:hidden, the outer letters
// were simply cut off rather than wrapping or scrolling — "MOVEURBULL"
// rendering as a cropped "DVEURBU". Rather than re-deriving every one of
// those fixed values for a second, narrow-screen layout, this scales the
// ENTIRE assembled wordmark group down as one unit below 760px, shrinking
// in sync with viewport width down to a 0.45 floor at 360px — small
// enough that the whole thing (bulls, text and all the invisible
// bull-slot padding alike) fits inside even a narrow phone's width.
function useHeaderScale() {
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const compute = () => {
      const w = window.innerWidth;
      if (w >= 760) {
        setScale(1);
        return;
      }
      const clamped = Math.max(360, Math.min(760, w));
      const t = (clamped - 360) / (760 - 360); // 0 at 360px, 1 at 760px
      setScale(0.45 + t * 0.55); // 0.45 .. 1.0
    };
    compute();
    window.addEventListener("resize", compute);
    return () => window.removeEventListener("resize", compute);
  }, []);
  return scale;
}

function BullSide({ flipped = false, visible }) {
  return (
    <motion.div
      initial={{ opacity: 1, scale: 1 }}
     animate={{
  opacity: visible ? 1 : 0,
  x: visible ? 0 : (flipped ? 90 : -90), // 👈 move OUT sideways (was 120)
  scale: visible ? 1 : 0.95,
}}
transition={{ duration: 0.35, ease: [0.4, 0, 0.2, 1] }}

      style={{
        position: "relative",
        width: 169, // was 225
        height: 165, // was 220
             }}
    >
      <img
        src="/bull_holding_back.png"
        style={{
           position: "absolute",

    width: "120px",     // was 160px
    bottom: "41px",      // was 55px
    left: flipped ? "21px" : "38px", // was 28px / 50px
     zIndex: 1,
    transform: flipped ? "scaleX(-1)" : "none",
        }}
      />

      <img
        src="/bull_holding_front.png"
        style={{
          position: "absolute",

    width: "68px",     // was 90px
    bottom: "98px",       // was 130px
    left: flipped ? "45px" : "64px", // was 60px / 85px

    zIndex: 3,
    transform: flipped ? "scaleX(-1)" : "none",
  }}
/>
    </motion.div>
  );
}

function WordBlock({ text, showBulls, startTextAnim }) {
  return (
    <div style={{ display: "flex", alignItems: "center" }}>
      <BullSide visible={showBulls} />

      <motion.div
        data-wordmark-text
        initial={{ y: -83, scale: 1 }}
       animate={
  startTextAnim
    ? {
        y: -56,
        scale: 1,
        textShadow: "0px 6px 16px rgba(0,0,0,0.25)",
      }
    : { y: -49, scale: 1 }
}
       transition={{
  duration: 0.35,
  ease: "easeOut",
}}
        style={{
          fontSize: 72, // was 96
          fontWeight: 900,
          margin: "0 -68px", // was -90px
          zIndex: 2,
          background: "linear-gradient(180deg, #24745A, #123F35)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
          textShadow: "0px 4px 10px rgba(0,0,0,0.2)",
          willChange: "transform",
        }}
      >
        {text}
      </motion.div>

      <BullSide flipped visible={showBulls} />
    </div>
  );
}

export default function Header() {
  // The homepage builds the gold contact bar into its own nav bar (bigger,
  // merged with the nav links — see SiteNav.jsx) instead of keeping it
  // fused to this banner — so on "/" specifically, this component renders
  // the banner only. Every other page (mover, admin, etc.) keeps this
  // exact header, bar included, unchanged.
  const pathname = usePathname();
  const isHomepage = pathname === "/";

  const [scrollSpeed, setScrollSpeed] = useState(1);
  // Subtle elevation once the page has actually scrolled — gives the
  // sticky header a quiet "lifted off the page" cue while scrolling
  // instead of staying visually flat against the content underneath it
  // forever. On the homepage specifically, this shadow is suppressed (see
  // the boxShadow line below) — SiteNav sits directly beneath Header
  // there and casts this exact same kind of shadow itself; both firing at
  // once put two overlapping drop-shadows right at their shared seam,
  // visible as a stray horizontal crease between them while scrolling
  // (confirmed live). Every other page has no SiteNav below it, so
  // Header's own shadow is still the only cue there.
  const [headerScrolled, setHeaderScrolled] = useState(false);
  const [showBulls, setShowBulls] = useState(true);
  const [showBar, setShowBar] = useState(false);
  const [startTextAnim, setStartTextAnim] = useState(false);
  const wordmarkScale = useHeaderScale();

// 🔥 MAIN ANIMATION TIMING
// Rebuilt to run as clear, sequential phases — slide in, hold, bulls exit,
// text settles, THEN header shrinks/nav grows — instead of several of
// these overlapping at once, and slowed down overall. Per feedback that
// the intro felt fidgety/unstable with too many things moving at the same
// time, each phase below only starts once the previous one's own
// transition has actually finished playing (see the matching transition
// durations on each animated element).
useEffect(() => {
  // Bulls hold their pose for a beat (~800ms) after sliding in before
  // stepping back out, instead of leaving almost as soon as they arrive —
  // gives the assembled logo a moment to actually register before
  // anything else starts moving again.
  const bullTimer = setTimeout(() => {
    setShowBulls(false);
  }, 550); // drops off right as MOVE/BULL finish sliding in (0.55s)

  // Starts only once the bulls' own exit transition (0.9s, from 1700ms)
  // has fully finished, so the text settle/UR reveal never overlaps with
  // the bulls still sliding away.
  const textTimer = setTimeout(() => {
    setStartTextAnim(true);
  }, 900); // bulls' exit (0.35s from 550ms) finishes here

  // Starts only once the text settle/UR pop-in (kicked off by textTimer)
  // has finished. The gold bar is position:absolute (out of flow), so
  // animating its own height/opacity in never moves anything outside
  // itself — no "lockstep with a shrink" concern here anymore now that
  // the header itself no longer shrinks at all (see this file's own
  // top-of-file comment).
  const barTimer = setTimeout(() => {
    setShowBar(true);
  }, 1250);

  return () => {
    clearTimeout(bullTimer);
    clearTimeout(textTimer);
    clearTimeout(barTimer);
  };
}, []);


// 🔥 SCROLL DETECTION (SEPARATE)
useEffect(() => {
  let ticking = false;

  const handleScroll = () => {
    if (!ticking) {
      window.requestAnimationFrame(() => {
        const y = window.scrollY;
        const velocity = Math.min(y / 300, 2);
setScrollSpeed(1 + velocity);
        setHeaderScrolled(y > 8);

        ticking = false;
      });

      ticking = true;
    }
  };

  window.addEventListener("scroll", handleScroll);

  return () => window.removeEventListener("scroll", handleScroll);
}, []);

return (
  <div
  data-site-header-root
  style={{
    ...styles.wrapper,
    position: "sticky",
    top: 0,
    zIndex: 999,
    boxShadow: headerScrolled && !isHomepage ? "0 2px 14px rgba(18, 63, 53, 0.14)" : "none",
    transition: "box-shadow 0.2s ease",
  }}
>
    <motion.div
      // Phones only: Header.module.css shrinks this to the logo's height.
      className={isHomepage ? css.homeBanner : undefined}
      style={{
        ...styles.bubble,
        position: "relative",
        // Constant from frame one, on every page — see this file's own
        // top-of-file comment for why there's no shrink/resize step at all.
        // overflow-x:clip + overflow-y:visible, not a single overflow
        // shorthand — this box's own LAYOUT height stays at the short
        // constant above regardless, but the bulls (rendered inside, see
        // the inner box's own comment) are taller than that and need to
        // bleed past this box's bottom edge instead of being cropped.
        // Plain overflow:visible was tried first — that also stopped
        // clipping the HORIZONTAL edges, and MOVE/BULL's own slide-in
        // starts at x:+-100vw (a full viewport width off-screen), which
        // then registered as real scrollable page width for as long as
        // that transition was in flight, producing an actual horizontal
        // scrollbar (confirmed live). Per-axis overflow is the fix: 'clip'
        // on X still fully suppresses that scrollable-width growth (unlike
        // a bare clip-path, which only affects painting, confirmed live it
        // does NOT stop the scrollbar) while 'visible' on Y lets the bulls
        // bleed, with no separate "wait for the slide to finish" gate
        // needed at all — this holds from frame one.
        height: isHomepage ? HEADER_FINAL_HEIGHT : BUBBLE_HEIGHT,
        overflowX: "clip",
        overflowY: "visible",
      }}
    >

      {/* top:0, not centered — every Y offset in WordBlock/the animate()
          calls below (the -56/-83/30/etc. values) was tuned assuming the
          wordmark lands inside a box anchored at its own top edge. Same
          per-axis overflow as the outer .bubble above, same reasoning —
          the bulls bleed past this box's bottom edge from frame one, while
          MOVE/BULL's own horizontal slide-in still can't blow out the
          page's scrollable width. This box's own background still only
          fills its own declared height, so nothing below (nav/the gold
          bar) ends up visually covered once the bulls fade out. */}
      <div
        className={isHomepage ? css.homeBannerFill : undefined}
        style={{
          position: "absolute",
          top: 0,
          left: 0,
          right: 0,
          height: HEADER_FINAL_HEIGHT,
          overflowX: "clip",
          overflowY: "visible",
          background: "#FFFFFF",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
            transform: `scale(${wordmarkScale})`,
            transformOrigin: "center top",
          }}
        >
          <motion.div
            animate={{ scale: 1.3, y: 30 }}
            transition={{
              duration: 0.25,
              ease: [0.2, 0.8, 0.2, 1],
            }}
            style={{
              transformOrigin: "center",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: 1,
            }}
          >
            {/* MOVE */}
            <motion.div
              initial={{ x: "-100vw" }}
              animate={{ x: 86 }} // was 115
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <WordBlock
                text="MOVE"
                showBulls={showBulls}
                startTextAnim={startTextAnim}
              />
            </motion.div>

            {/* UR */}
            <motion.div
  initial={{ opacity: 0, scale: 0.2, y: -56 }}
  animate={{
    opacity: startTextAnim ? 1 : 0,
    y: -56, // was -74
    scale: startTextAnim ? 1 : 0.2,
    backgroundPosition: ["0% center", "200% center"],
  }}
  transition={{
    duration: 0.4,
    backgroundPosition: {
      repeat: Infinity,
      duration: 7,
      ease: "linear",
    },
  }}
  style={{
    fontSize: 68, // was 90
    fontWeight: 900,
    margin: "0 -15px", // was -20px
    background: "linear-gradient(90deg, #B8882A, #E4C067, #B8882A)",
    backgroundSize: "200% auto",
    WebkitBackgroundClip: "text",
    WebkitTextFillColor: "transparent",
  }}
>
  UR
</motion.div>

            {/* BULL */}
            <motion.div
              initial={{ x: "100vw" }}
              animate={{ x: -86 }} // was -115
              transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
            >
              <WordBlock
                text="BULL"
                showBulls={showBulls}
                startTextAnim={startTextAnim}
              />
            </motion.div>
          </motion.div>
        </div>
      </div>

      {/* Homepage: phone + email at the top left of the white strip,
          sliding in once the wordmark intro has finished (same moment
          other pages' contact bar appears). */}
      {isHomepage && (
        <motion.div
          className={css.contact}
          style={{ height: HEADER_FINAL_HEIGHT }}
          initial={{ opacity: 0, x: -16 }}
          animate={showBar ? { opacity: 1, x: 0 } : { opacity: 0, x: -16 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
        >
          <a href="tel:+18136080788" className={css.link}>
            <span className={css.icon}><PhoneIcon /></span>
            (813) 608-0788
          </a>
          <a href="mailto:Moveurbull@gmail.com" className={css.link}>
            <span className={css.icon}><MailIcon /></span>
            Moveurbull@gmail.com
          </a>
        </motion.div>
      )}

      {!isHomepage && (
      <>
      {/* 🔹 GOLD BAR (OUTSIDE SHRINK) — position:absolute, top pinned to
          the now-constant HEADER_FINAL_HEIGHT (the header itself no longer
          shrinks — see this file's own top-of-file comment — so this no
          longer needs to track a live-animated value to stay adjacent, a
          plain constant is exactly as correct). Its own height (0->45,
          independent animation) is unrelated — that's "how tall the bar
          itself is", separate from "where its top sits". Was also gated on
          isAtTop (hid again on scroll past 60px) — per feedback it should
          stay up permanently once it's first popped in, so that's gone
          now; showBar alone (set once, true forever after the intro) is
          enough. */}
      <motion.div
        initial={{ height: 0, opacity: 0 }}
       animate={{
  height: showBar ? 45 : 0,
  opacity: showBar ? 1 : 0,
}}
        transition={{
  duration: 0.35,
  ease: [0.22, 1, 0.36, 1],
  backgroundPosition: {
    repeat: Infinity,
    duration: 6,
    ease: "linear",
  },
}}
        style={{
          position: "absolute",
          top: HEADER_FINAL_HEIGHT,
          left: 0,
          right: 0,
          // Was a full-width gold gradient bar — per the redesign brief
          // ("avoid large mustard-yellow backgrounds"), this is now the
          // dominant forest green instead, with gold reserved for the
          // wrapper's own thin 1px trim around .bubble.
          background: "#123F35",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          overflow: "hidden",
          boxShadow: "0 -4px 20px rgba(0,0,0,0.15)",
        }}
      >
      <div style={{ position: "relative", width: "100%", height: "100%" }}>

<motion.div
  animate={{
    x: ["-120%", "120%"],
  }}
 transition={{
  repeat: Infinity,
 duration: shimmerDuration / (1 + (scrollSpeed - 1) * 0.5),
  ease: "linear",
}}
  style={{
    position: "absolute",
    top: 0,
    left: 0,
    width: "50%", // 👈 KEY CHANGE (not full width)
    height: "100%",
    background:
      "linear-gradient(110deg, transparent 0%, rgba(255,255,255,0.2) 45%, rgba(255,255,255,0.3) 50%, rgba(255,255,255,0.2) 55%, transparent 100%)",
    filter: "blur(8px)", // 👈 softer glow
    opacity: 0.4,
    pointerEvents: "none",
    zIndex: 1,
  }}
/>

    {/* 🔥 TEXT (unchanged logic, just sits above shimmer) */}
  <motion.div
    initial={{ opacity: 0, y: -30 }}
    animate={
      showBar
        ? { opacity: 1, y: 0 }
        : { opacity: 0, y: -30 }
    }
    transition={{
      duration: 0.35,
      ease: [0.22, 1, 0.36, 1],
    }}
    style={{
  fontWeight: 1000, // 🔥 less chunky
  // Same fixed-px-with-no-narrow-handling issue as the wordmark above —
  // at 23px this line (phone + email together) is wider than a phone
  // screen, so it was getting cropped by this bar's own overflow:hidden
  // just like "MOVEURBULL" was. The bar's own height is fixed (shared
  // with .bubble's BUBBLE_HEIGHT constant elsewhere), so there's no room
  // to wrap onto a second line without that cascading into other already-
  // tuned sizing — instead this drops the email below 760px and keeps
  // just the phone number (the one a mobile visitor actually taps),
  // scaled down enough to comfortably fit on its own on one line.
  fontSize: Math.max(15, 23 * wordmarkScale), // was 30 — scaled with the rest of the header
  color: "#FFFFFF",
  position: "relative",
  zIndex: 2,

  display: "flex",           // 🔥 FIX alignment
  alignItems: "center",
  justifyContent: "center",
  gap: 9,                  // was 12
  padding: "0 8px",

  letterSpacing: "0.5px",   // 🔥 subtle polish
}}
  >
    <span style={{ fontSize: 17 }}>📞</span>
<span>(813) 608-0788</span>

{wordmarkScale >= 1 && (
  <>
    <span style={{ opacity: 0.5 }}>•</span>
    <span>Moveurbull@gmail.com</span>
  </>
)}
  </motion.div>

</div>
      </motion.div>
      </>
      )}

    </motion.div>
  </div>
);
}

const styles = {
  wrapper: {
    width: "100%",
    padding: "1px 1px 0",
    background: "#D5A52B",
  },

  // Clean white banner surface (was a beige fill) per the redesign
  // brief's "Clean white... navigation, refined logo presentation".
  bubble: {
    width: "100%",
   background: "#FFFFFF",
    borderRadius: "0px",
    padding: "1px 0",
    border: "0px solid #D5A52B",
    // boxShadow removed — was a thin dark line along the bubble's own
    // bottom edge, meant to separate it from the gold nav bar below; with
    // SiteNav now also white (see its own comment), that shadow just read
    // as a stray dark seam between two white bands instead.
  },
};