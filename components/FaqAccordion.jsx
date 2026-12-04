"use client";
import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import styles from "./FaqAccordion.module.css";
import usePrefersReducedMotion from "../lib/usePrefersReducedMotion";

// Single-open accordion — real <button aria-expanded> headers (native
// keyboard nav for free), framer-motion height:auto panel reusing the
// same AnimatePresence pattern Homepage.jsx already uses for its booking
// tab panel, so the expand/collapse feel consistent across the page.
export default function FaqAccordion({ items }) {
  const [openIndex, setOpenIndex] = useState(null);
  const reduced = usePrefersReducedMotion();

  const toggle = (i) => setOpenIndex((cur) => (cur === i ? null : i));

  return (
    <div className={styles.accordion}>
      {items.map((item, i) => {
        const isOpen = openIndex === i;
        const panelId = `faq-panel-${i}`;
        const headingId = `faq-heading-${i}`;
        return (
          <div key={item.q} className={styles.item}>
            <h3 className={styles.questionRow}>
              <button
                type="button"
                id={headingId}
                className={styles.questionBtn}
                aria-expanded={isOpen}
                aria-controls={panelId}
                onClick={() => toggle(i)}
              >
                <span>{item.q}</span>
                <span className={`${styles.chevron} ${isOpen ? styles.chevronOpen : ""}`} aria-hidden="true">
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M6 9l6 6 6-6" />
                  </svg>
                </span>
              </button>
            </h3>
            <AnimatePresence initial={false}>
              {isOpen && (
                <motion.div
                  id={panelId}
                  role="region"
                  aria-labelledby={headingId}
                  initial={reduced ? false : { height: 0 }}
                  animate={{ height: "auto" }}
                  exit={reduced ? undefined : { height: 0 }}
                  transition={{ duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  className={styles.panelWrap}
                >
                  <p className={styles.answer}>{item.a}</p>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}
