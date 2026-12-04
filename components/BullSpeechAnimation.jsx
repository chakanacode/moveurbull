"use client";
// components/BullSpeechAnimation.jsx
//
// Speech-bubble-trail + speech-box animation layered OVER the hero bull
// image — this component never touches bull.png itself, it just draws on
// top of it. Self-contained/reusable: the parent only needs to give its
// root a positioned box (position:relative/absolute ancestor) with the SAME
// aspect ratio as bull.png (612:408) — this fills that box (position:
// absolute; inset:0) and plots every coordinate below directly in the
// image's own 612x408 pixel space, via the SVG's viewBox. That's what makes
// the whole thing responsive for free: scale the box, everything scales
// with it, no viewport-relative px anywhere.
//
// Sequence (Framer Motion for all the animation itself; plain setTimeout
// only for the deliberate pauses between steps, per spec):
//   5s wait once in view -> dot 1 (smallest) -> pause -> dot 2 -> pause ->
//   dot 3 -> pause -> dot 4 (biggest, right by the box) -> pause -> the big
//   bold black box expands in -> the tagline fades/slides into it -> the CTA
//   button appears. Runs once, the first time this scrolls into view
//   (useInView, { once: true }), and jumps straight to the finished frame
//   with no animation/no wait under prefers-reduced-motion.
//
// ---- CHECK FOR YOUR PROJECT ----
// MOUTH_X/MOUTH_Y and the CLOUD_*/BOX_* constants are eyeballed against
// bull.png — nudge them if the trail/box drift off the bull's actual mouth
// once you see it rendered at real size. The box used to be a hand-drawn
// cloud shape (CLOUD_PATH/TAIL_PATH, an SVG path) — replaced with a plain
// rounded rect per feedback ("big bold black box" instead of a cloud).

import { motion, useAnimation, useInView, useReducedMotion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import styles from "./BullSpeechAnimation.module.css";

// bull.png's own pixel dimensions (see the Node PNG-header check earlier in
// this project's history) — the viewBox below matches this exactly.
const VB_W = 612;
const VB_H = 408;

// Center of the bull's snout/mouth, in bull.png's own pixel coordinates.
const MOUTH_X = 300;
const MOUTH_Y = 210;

// Where the dot trail ends and the cloud sits — flipped to the RIGHT of the
// mouth now (was to the left), per feedback ("flip the box to the other
// side"). Mirrored across MOUTH_X from the previous left-side position
// (CLOUD_X was -245, CURVE_END_X -65, CURVE_CTRL_X 100) rather than changed
// independently, so the trail's curve shape/proportions stay identical,
// just reflected — same for CURVE_END_X/CURVE_CTRL_X below.
//
// CLOUD_X/CLOUD_Y/BUBBLE_SHAPE_Y/BOX_HALF_W/BOX_HALF_H/CURVE_* below are all
// scaled by 450/518 (≈0.8687) from their previous values — MOUTH_X/Y are
// NOT, deliberately. .bullSpeechFrame (Homepage.module.css) grew ~15% per
// feedback ("bull bigger"), and every one of these is a viewBox-unit
// coordinate that maps to screen pixels as (value/612)*frameWidth — so
// MOUTH_X/Y correctly track the bull's own (now bigger) mouth as the frame
// scale grows, but CLOUD_X etc. would otherwise grow right along with it
// and push the cloud's screen position further right, which is exactly
// what started overlapping the Thumbtack badge in the top-right corner.
// Dividing these by the same 518/450 growth factor cancels that out and
// keeps the cloud at its previous screen position/size regardless of how
// big the bull himself renders.
const CLOUD_X = 815; // was 782, 900 before that (nudged right a little more from 845 before that), per feedback — moved right again per follow-up feedback ("lower and more to the right")
// CLOUD_Y/BUBBLE_SHAPE_Y both nudged +9 (290→299, 193→202, same 97-unit gap
// between them preserved) after the hero row/header got scaled to 75% of
// their previous size — the bubble's own position was still in the OLD
// viewBox-unit coordinates, which no longer centered it correctly inside
// the now-smaller header-to-CTA-bar gap (clipping the header above, nearly
// touching the CTA bar below). Re-measured via live DOM rects and solved
// for a center that clears both again, same method as the original tuning.
// Both nudged +13 again (260→273, 175→188) after .bullSpeechFrame's own
// translateY sink was removed (see Homepage.module.css) — removing that
// sink pulled the whole frame (bull AND cloud, same coordinate space) up
// by the same amount the sink used to push it down, which is exactly what
// closed the "dead space above the horns" gap per feedback, but it also
// pulled the cloud up far enough to clip into the header. This re-measured
// nudge restores a clean ~12px clearance for the cloud without
// reintroducing any gap above the bull (that's controlled by the frame's
// own position now, not this constant).
// Nudged +10 again per feedback ("have the text in the center of the
// bubble") — measured the text stack's gap to the cloud's top edge (26px)
// vs the button's gap to the cloud's bottom edge (44px) and this closes
// most of that 18px imbalance (CLOUD_Y feeds both the text AND button
// formulas below with the same offset, so it shifts the whole text+button
// group down as one unit rather than changing the gap between them). Then
// nudged further to 320 per a follow-up reference image showing the text
// sitting noticeably lower than dead-center — more gap above it than below
// the button, not the equal-margins split the previous nudge landed on.
const CLOUD_Y = 320; // was 303, 293, 273, 260, 299 before that
const CLOUD_SCALE = 1.25;

// The bubble SHAPE is drawn at this Y, separately from CLOUD_Y itself
// which the text/button anchors below still use unchanged (offset by the
// same +9 as CLOUD_Y above, so the gap between the two stays the same
// 97 units).
const BUBBLE_SHAPE_Y = 208; // was 188, 175, 202 before that

// Quadratic-bezier waypoints for the trail's curve (bows upward, rather than
// a straight line from mouth to cloud).
const CURVE_END_X = 578; // was 665
const CURVE_END_Y = 126; // was 145
const CURVE_CTRL_X = 434; // was 500
const CURVE_CTRL_Y = 78; // was 90

function bezierPoint(t) {
  const mt = 1 - t;
  return {
    x: mt * mt * MOUTH_X + 2 * mt * t * CURVE_CTRL_X + t * t * CURVE_END_X,
    y: mt * mt * MOUTH_Y + 2 * mt * t * CURVE_CTRL_Y + t * t * CURVE_END_Y,
  };
}

// Closer to the bull = smaller, growing toward the cloud — bubble 1
// (closest to the mouth, appears first) is the smallest of the four, bubble
// 4 (right before the cloud) the biggest.
const BUBBLES = [0.22, 0.45, 0.68, 0.88].map((t, i) => ({
  ...bezierPoint(t),
  r: [5.5, 8, 11, 15][i],
}));

// Comic-style cloud outline, per feedback with a reference image — lobes
// all the way around the perimeter (not just on top, which is what the
// previous overlapping-circles version had) as ONE clean unified outline,
// not separate overlapping shapes with visible seams. Built the same way
// as the first cloud pass: walk N points around an ellipse, connect each
// consecutive pair with an outward-bulging arc. More points than that
// first pass (12, was 8) and a tuned radius so the lobes read as distinct
// rounded scallops — closer in spirit to the circles version's "circular
// design" look, but as a single clean border like the reference.
// Grown substantially (was 235/190) to fit the "Moving?" dual-tone text
// stack now moved inside this bubble (headline + divider + subtext +
// divider, all at their original big/bold sizes — kept as-is per
// feedback "I still want it to be bold") plus the button below it,
// per feedback ("make the bubble fit the text").
const BOX_HALF_W = 235; // was 250, 278, 320 before that — narrower per feedback ("slightly less wide"); pulled in a bit further than the first pass once moving the cloud right/down (below) left it 10px into the Thumbtack badge
const BOX_HALF_H = 176; // was 196, 174, 200, 240, then 220 before that — taller per feedback ("more tall if need be"), to compensate for the narrower width above; pulled back in from 196 once moving the cloud down left its bottom edge only 1px clear of the CTA bar

// Math.cos/sin/sqrt can differ in their last bit between the server's
// Node/V8 and the browser's JS engine for the same input — usually
// invisible, but it was printing a different decimal string for the same
// number in the <path> d attribute server- vs client-side, which React
// flagged as a hydration mismatch. Rounding every coordinate to 2 decimal
// places before it goes into the string means both sides round to the same
// printed digits even if the raw floats differ in some far-right bit.
const round2 = (n) => Math.round(n * 100) / 100;

function buildCloudPath(hw, hh) {
  const a = hw * 0.78;
  const b = hh * 0.76;
  const BUMPS = 12;
  const points = [];
  for (let i = 0; i < BUMPS; i++) {
    const angle = (i / BUMPS) * Math.PI * 2;
    points.push({ x: round2(a * Math.cos(angle)), y: round2(b * Math.sin(angle)) });
  }

  let d = `M ${points[0].x},${points[0].y}`;
  for (let i = 1; i <= points.length; i++) {
    const p = points[i % points.length];
    const prev = points[i - 1];
    const dx = p.x - prev.x;
    const dy = p.y - prev.y;
    const dist = Math.sqrt(dx * dx + dy * dy);
    const r = round2(dist * 0.8);
    d += ` A ${r},${r} 0 0 1 ${p.x},${p.y}`;
  }
  return d + " Z";
}

const BUBBLE_PATH = buildCloudPath(BOX_HALF_W, BOX_HALF_H);

const bubbleVariants = {
  hidden: { opacity: 0, scale: 0 },
  visible: { opacity: 1, scale: 1 },
};

const cloudVariants = {
  hidden: { opacity: 0, scale: 0.3 },
  visible: { opacity: 1, scale: 1 },
};

const fadeUpVariants = {
  hidden: { opacity: 0, y: 12 },
  visible: { opacity: 1, y: 0 },
};

export default function BullSpeechAnimation({ onDismiss } = {}) {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true, amount: 0.4 });
  const reducedMotion = useReducedMotion();
  // "Click here to hear how we move" dismisses the whole bubble (cloud +
  // text + itself) once clicked — this just tracks that so the button's own
  // anchor can stop intercepting clicks once it's faded out (a fully
  // transparent element is still clickable otherwise).
  const [dismissed, setDismissed] = useState(false);

  // Fixed count (4), declared explicitly rather than via .map(useAnimation) —
  // same number of hook calls every render either way, but this reads clearly
  // as safe under the rules of hooks instead of relying on array-length
  // stability being obvious at a glance.
  const bubbleControls = [useAnimation(), useAnimation(), useAnimation(), useAnimation()];
  const cloudControls = useAnimation();
  const textControls = useAnimation();
  const buttonControls = useAnimation();

  useEffect(() => {
    if (!inView) return;

    if (reducedMotion) {
      // .set() looked like the right call here (instant, no transition) but
      // doesn't actually take effect on these controls in the installed
      // framer-motion version — confirmed by testing directly. .start() with
      // duration: 0 does the same job (jumps straight to the end state, no
      // visible motion) and reliably works, so that's what's used instead.
      const instant = { duration: 0 };
      Promise.all([
        ...bubbleControls.map((c) => c.start("visible", instant)),
        cloudControls.start("visible", instant),
        textControls.start("visible", instant),
        buttonControls.start("visible", instant),
      ]);
      return;
    }

    let cancelled = false;
    const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const STEP_PAUSE = 500; // deliberate beat between each bubble/the cloud, not just back-to-back

    async function play() {
      await wait(5000); // wait 5s before the sequence starts at all
      if (cancelled) return;

      for (const c of bubbleControls) {
        if (cancelled) return;
        await c.start("visible", { type: "spring", stiffness: 380, damping: 18 });
        if (cancelled) return;
        await wait(STEP_PAUSE);
      }
      if (cancelled) return;
      await cloudControls.start("visible", { type: "spring", stiffness: 220, damping: 20 });
      if (cancelled) return;
      await textControls.start("visible", { duration: 0.35, ease: "easeOut" });
      if (cancelled) return;
      await buttonControls.start("visible", { duration: 0.3, ease: "easeOut" });
    }
    play();

    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inView, reducedMotion]);

  const dismissBubble = () => {
    setDismissed(true);
    bubbleControls.forEach((c) => c.start("hidden", { duration: 0.2, ease: "easeIn" }));
    cloudControls.start("hidden", { duration: 0.3, ease: "easeIn" });
    // textControls (the "Moving?" stack) was made permanent, then briefly
    // tied to the later GOT IT LET'S MOVE click instead — per this
    // follow-up it should go back to disappearing right here, with
    // everything else, the moment this button is clicked.
    textControls.start("hidden", { duration: 0.2, ease: "easeIn" });
    buttonControls.start("hidden", { duration: 0.2, ease: "easeIn" });
    // Tells Homepage.jsx to open the "how we move" info box — that's a
    // layout-level change (pushes the gold bar down), so it can't live in
    // this self-contained overlay component; the parent owns it instead.
    onDismiss?.();
  };

  // The "Moving?" text stack now lives inside the right-side bubble itself
  // (was free-floating on the left) — per feedback, moved in alongside the
  // button, the old two-sentence copy removed. Offsets widened further
  // (was -65/+90) now that the bubble/stack have both grown to fit the
  // bigger "Moving?" headline+subtext above the button.
  const bubbleTextLeftPct = (CLOUD_X / VB_W) * 100;
  const bubbleTextTopPct = ((CLOUD_Y - 115 * CLOUD_SCALE) / VB_H) * 100;
  const buttonLeftPct = (CLOUD_X / VB_W) * 100;
  // Was +165, then +20, then +8 — pulled up further still per follow-up
  // feedback ("higher and bigger"). The cloud narrows a lot as you go down
  // from its widest point (per a live isPointInFill scan: ~390px of local
  // width just below the subtext's divider vs. only ~254px down near +8's
  // old position), so moving the button up into that wider band is what
  // makes room for it to actually BE bigger without poking through the
  // outline again like the last attempt did.
  const buttonTopPct = ((CLOUD_Y - 10 * CLOUD_SCALE) / VB_H) * 100;

  return (
    <div ref={ref} className={styles.wrap}>
      <svg className={styles.svg} viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="xMidYMid meet">
        {BUBBLES.map((b, i) => (
          <motion.circle
            key={i}
            cx={b.x}
            cy={b.y}
            r={b.r}
            fill="#f3eee0"
            stroke="#ffffff"
            strokeWidth={2.5}
            initial="hidden"
            animate={bubbleControls[i]}
            variants={bubbleVariants}
            style={{ transformOrigin: `${b.x}px ${b.y}px` }}
          />
        ))}

        <motion.g
          initial="hidden"
          animate={cloudControls}
          variants={cloudVariants}
          style={{ transformOrigin: `${CLOUD_X}px ${BUBBLE_SHAPE_Y}px` }}
        >
          <g transform={`translate(${CLOUD_X} ${BUBBLE_SHAPE_Y}) scale(${CLOUD_SCALE})`}>
            <path d={BUBBLE_PATH} fill="#ffffff" stroke="#000000" strokeWidth={6} strokeLinejoin="round" />
          </g>
        </motion.g>
      </svg>

      <div className={styles.bubbleTextAnchor} style={{ left: `${bubbleTextLeftPct}%`, top: `${bubbleTextTopPct}%` }}>
        <motion.div
          className={styles.bubbleTextStack}
          initial="hidden"
          animate={textControls}
          variants={fadeUpVariants}
        >
          <p className={styles.cloudHeadline}>Moving?</p>
          <div className={styles.cloudDividerGreen} />
          <p className={styles.cloudSubtext}>leave ur bull to us</p>
          <div className={styles.cloudDividerBlack} />
        </motion.div>
      </div>

      <div
        className={styles.cloudButtonAnchor}
        style={{ left: `${buttonLeftPct}%`, top: `${buttonTopPct}%`, pointerEvents: dismissed ? "none" : undefined }}
      >
        <motion.button
          type="button"
          className={styles.cloudButton}
          initial="hidden"
          animate={buttonControls}
          variants={fadeUpVariants}
          onClick={dismissBubble}
        >
          Click to see how we move
        </motion.button>
      </div>
    </div>
  );
}
