"use client";
import { useEffect, useState } from "react";

// Single shared source of truth for "should this page animate" — every
// framer-motion usage added in the premium-redesign pass reads this
// instead of re-deriving its own matchMedia check. Defaults to false so
// server-rendered markup matches the pre-hydration client render; updates
// on mount and reacts live if the OS setting changes mid-session.
export default function usePrefersReducedMotion() {
  const [reduced, setReduced] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(mq.matches);
    const onChange = (e) => setReduced(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return reduced;
}
