"use client";

import { motion } from "framer-motion";
import { useEffect, useState } from "react";

const shimmerDuration = 3;
const green = "#0B3D2E";

function BullSide({ flipped = false, visible }) {
  return (
    <motion.div
      initial={{ opacity: 1, scale: 1 }}
     animate={{
  opacity: visible ? 1 : 0,
  x: visible ? 0 : (flipped ? 120 : -120), // 👈 move OUT sideways
  scale: visible ? 1 : 0.95,
}}
transition={{ duration: 0.8, ease: [0.4, 0, 0.2, 1] }}

      style={{
        position: "relative",
        width: 225,
        height: 220,
             }}
    >
      <img
        src="/bull_holding_back.png"
        style={{
           position: "absolute",

    width: "160px",     // 🔥 control size HERE
    bottom: "55px",      // 🔥 move up/down
    left: flipped ? "28px" : "50px",
     zIndex: 1,
    transform: flipped ? "scaleX(-1)" : "none",
        }}
      />

      <img
        src="/bull_holding_front.png"
        style={{
          position: "absolute",

    width: "90px",     // 🔥 separate size control
    bottom: "130px",       // 🔥 align head
    left: flipped ? "60px" : "85px",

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
        initial={{ y: -110, scale: 1 }}
       animate={
  startTextAnim
    ? {
        y: -74,
        scale: 1,
        textShadow: "0px 6px 16px rgba(0,0,0,0.25)",
      }
    : { y: -65, scale: 1 }
}
       transition={{
  duration: 0.35,
  ease: "easeOut",
}}
        style={{
          fontSize: 96,
          fontWeight: 900,
          margin: "0 -90px", 
          zIndex: 2,
          background: "linear-gradient(180deg, #1a6a52, #0B3D2E)",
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
  const [scrollSpeed, setScrollSpeed] = useState(1);
  const [showBulls, setShowBulls] = useState(true);
  const [showBar, setShowBar] = useState(false);
  const [startTextAnim, setStartTextAnim] = useState(false);
  const [impact, setImpact] = useState(false);
  const [shrinkHeader, setShrinkHeader] = useState(false);
  const [isAtTop, setIsAtTop] = useState(true);
// 🔥 MAIN ANIMATION TIMING
useEffect(() => {
  const bullTimer = setTimeout(() => {
    setTimeout(() => {
      setShowBulls(false);

      setImpact(true);
      setTimeout(() => setImpact(false), 300);
    }, 120);
  }, 1150);

  const textTimer = setTimeout(() => {
    setStartTextAnim(true);
  }, 1600);

  const barTimer = setTimeout(() => {
    setShowBar(true);
  }, 2000);

  const shrinkTimer = setTimeout(() => {
    setShrinkHeader(true);
  }, 1800);

  return () => {
    clearTimeout(bullTimer);
    clearTimeout(textTimer);
    clearTimeout(barTimer);
    clearTimeout(shrinkTimer);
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
        setIsAtTop((prev) => {
          if (prev && y > 60) return false;
          if (!prev && y < 20) return true;
          return prev;
        });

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
  style={{
    ...styles.wrapper,
    position: "sticky",
    top: 0,
    zIndex: 999,
  }}
>
    <div style={styles.bubble}>

      {/* 🔹 SHRINK HEADER (ONLY ONE) */}
      <motion.div
        initial={{ height: 220 }}
        animate={{ height: shrinkHeader ? 120 : 220 }}
        transition={{
          duration: 0.35,
          ease: [0.22, 1, 0.36, 1],
        }}
        style={{ overflow: "hidden" }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <motion.div
            animate={
              impact
                ? { scale: [1.3, 1.26, 1.3], y: [40, 44, 40] }
                : { scale: 1.3, y: 40 }
            }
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
              animate={{ x: 115 }}
              transition={{ duration: 0.7 }}
            >
              <WordBlock
                text="MOVE"
                showBulls={showBulls}
                startTextAnim={startTextAnim}
              />
            </motion.div>

            {/* UR */}
            <motion.div
  initial={{ opacity: 0, scale: 0.2, y: -74 }}
  animate={{
    opacity: startTextAnim ? 1 : 0,
    y: -74,
    scale: startTextAnim ? 1 : 0.2,
    backgroundPosition: ["0% center", "200% center"],
  }}
  transition={{
    duration: 0.4,
    backgroundPosition: {
      repeat: Infinity,
      duration: 4,
      ease: "linear",
    },
  }}
  style={{
    fontSize: 90,
    fontWeight: 900,
    margin: "0 -20px",
    background: "linear-gradient(90deg, #C89B2E, #FFD54F, #C89B2E)",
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
              animate={{ x: -115 }}
              transition={{ duration: 0.7 }}
            >
              <WordBlock
                text="BULL"
                showBulls={showBulls}
                startTextAnim={startTextAnim}
              />
            </motion.div>
          </motion.div>
        </div>
      </motion.div>

      {/* 🔹 GOLD BAR (OUTSIDE SHRINK) */}
      
      <motion.div
        initial={{ height: 0, opacity: 0 }}
       animate={{
  height: showBar && isAtTop ? 45 : 0,
  opacity: showBar && isAtTop ? 1 : 0,
}}
        transition={{
  duration: 0.5,
ease: "easeOut",
  backgroundPosition: {
    repeat: Infinity,
    duration: 6,
    ease: "linear",
  },
}}
        style={{
          width: "100%",
          background: "linear-gradient(90deg, #C89B2E, #FFD54F, #C89B2E)",
backgroundSize: "200% auto",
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
      "linear-gradient(110deg, transparent 0%, rgba(255,255,255,0.35) 45%, rgba(255,255,255,0.5) 50%, rgba(255,255,255,0.35) 55%, transparent 100%)",
    filter: "blur(8px)", // 👈 softer glow
    opacity: 0.7,
    pointerEvents: "none",
    zIndex: 1,
  }}
/>

    {/* 🔥 TEXT (unchanged logic, just sits above shimmer) */}
  <motion.div
    initial={{ opacity: 0, y: -30 }}
    animate={
      showBar && isAtTop
        ? { opacity: 1, y: 0 }
        : { opacity: 0, y: -30 }
    }
    transition={{
      duration: 0.35,
      ease: [0.22, 1, 0.36, 1],
    }}
    style={{
  fontWeight: 1000, // 🔥 less chunky
  fontSize: 30, // 🔥 cleaner scale
  color: "#0B3D2E",
  position: "relative",
  zIndex: 2,

  display: "flex",           // 🔥 FIX alignment
  alignItems: "center",
  justifyContent: "center",
  gap: 12,                  // 🔥 spacing between items

  letterSpacing: "0.5px",   // 🔥 subtle polish
}}
  >
    <span style={{ fontSize: 22 }}>📞</span>
<span>(813) 608-0788</span>

<span style={{ opacity: 0.5 }}>•</span>

<span>Moveurbull@gmail.com</span>
  </motion.div>

</div>
      </motion.div>

    </div>
  </div>
);
}

const styles = {
  wrapper: {
    width: "100%",
    padding: "1px 1px 0",
  },

  bubble: {
    width: "100%",
   background: "#e8e0d0",
    borderRadius: "0px",
    padding: "1px 0",
    border: "0px solid #d4a017",
    boxShadow: "0 1px 1px rgba(0,0,0,0.2)",
  },
};