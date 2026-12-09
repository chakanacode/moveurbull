"use client";
import { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import styles from "./SiteNav.module.css";
import usePrefersReducedMotion from "../lib/usePrefersReducedMotion";

// Sticky top nav for the homepage, mounted directly above the hero.
// `onBook` opens the existing inline booking tab (Homepage owns that
// state); the other links are plain in-page anchors to sections Homepage
// renders.
//
// The header's intro (Header.js: MOVE/BULL slide in, bulls drop off at
// 550ms, wordmark settles by ~1.25s) plays first; then this bar's links
// fade in AND the bar's side "corners" turn forest green, leaving a white
// tab around the links that hangs from the logo area (per request).
// Starts as soon as the header bulls step off (550ms) so the bar closes in
// WHILE the logo is still forming, instead of waiting for it to finish.
const HEADER_INTRO_DONE_MS = 550;
const EASE = [0.22, 1, 0.36, 1];

const LINKS = [
  // "Book Move" opens the booking panel (same as the hero's button).
  { href: "#book", label: "Book Move", book: true },
  // "Edit Move" opens the edit-your-booking panel (same as the footer link).
  { href: "#edit", label: "Edit Move", edit: true },
  { href: "#how-it-works", label: "How We Move" },
  // The full reviews page (all Google + Thumbtack reviews, per request).
  { href: "/reviews", label: "Reviews" },
];

// Small line icons for the phone-only contact line in the lip.
const glyph = {
  width: 12,
  height: 12,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2.2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};
const PhoneGlyph = () => (
  <svg {...glyph}>
    <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z" />
  </svg>
);
const MailGlyph = () => (
  <svg {...glyph}>
    <rect x="2.5" y="5" width="19" height="14" rx="2" />
    <path d="m3 7 9 6 9-6" />
  </svg>
);

export default function SiteNav({ onBook, onEditMove }) {
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const reduced = usePrefersReducedMotion();
  // Always starts hidden and waits for HEADER_INTRO_DONE_MS, regardless of
  // reduced motion — per feedback this bar must not appear until Header's
  // own bull intro has actually finished, full stop, not just "skip the
  // animation": reduced motion only changes HOW it then appears (snaps in
  // instantly instead of sweeping in) below, never WHEN.
  const [show, setShow] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    const t = setTimeout(() => setShow(true), HEADER_INTRO_DONE_MS);
    return () => clearTimeout(t);
  }, []);

  // Close the mobile menu after any in-page navigation so it doesn't stay
  // open over the section the visitor just jumped to.
  // The white "sheet" behind the bar starts full width (the header bulls
  // stand on it during the intro), then its sides slide inward until it
  // exactly matches the tab around the links — the corners tuck into the
  // lip. Insets are measured from the real tab so they track font/width
  // changes; re-measured on resize.
  const navRef = useRef(null);
  const tabRef = useRef(null);
  const [sheetInsets, setSheetInsets] = useState(null);
  useEffect(() => {
    const measure = () => {
      const nav = navRef.current;
      const tab = tabRef.current;
      if (!nav || !tab) return;
      const n = nav.getBoundingClientRect();
      const r = tab.getBoundingClientRect();
      setSheetInsets({ left: r.left - n.left, right: n.right - r.right });
    };
    measure();
    window.addEventListener("resize", measure);
    document.fonts?.ready?.then(measure);
    return () => window.removeEventListener("resize", measure);
  }, []);

  const handleLinkClick = (e, link) => {
    setMenuOpen(false);
    if (link?.edit && onEditMove) {
      e.preventDefault();
      onEditMove();
      return;
    }
    if (link?.book) {
      e.preventDefault();
      onBook();
    }
  };

  const handleBook = () => {
    setMenuOpen(false);
    onBook();
  };

  // Per-element entrance (not a single reveal on the whole bar) — Book
  // Now slides in from the left, each link fades/rises individually with
  // its own stagger, contact info slides in from the right, all gated on
  // the same `show` (still waiting for Header's bull intro, per its own
  // comment above). Reduced motion keeps gating on `show` — still nothing
  // visible until Header's intro is done — but collapses duration/delay
  // to 0 so it snaps straight to the end state instead of sliding/fading,
  // rather than branching every element into a separate plain-tag copy.
  const t = (duration, delay) => (reduced ? { duration: 0, delay: 0 } : { duration, delay, ease: EASE });

  return (
    <header className={styles.navSticky}>
      {/* .nav's own white background/box-shadow is always painted, from
          frame one, independent of the per-element entrance below — see
          the color-seam history this avoided (Header's bulls bleed down
          into this bar's own space during the intro; this bar's white
          backdrop has to already be there for that to look right). */}
      <div
        ref={navRef}
        className={`${styles.nav} ${scrolled ? styles.navScrolled : ""} ${show ? styles.navSettled : ""}`}
        style={
          show && sheetInsets
            ? { "--sheet-l": `${sheetInsets.left}px`, "--sheet-r": `${sheetInsets.right}px` }
            : undefined
        }
      >
        <div className={styles.sheet} aria-hidden="true" />
        <div className={styles.revealWrap}>
          <div className={styles.inner}>
            <div ref={tabRef} className={styles.tab}>
            <nav className={styles.links} aria-label="Primary">
              {LINKS.map((link, i) => (
                <motion.a
                  key={link.label}
                  href={link.href}
                  className={styles.link}
                  onClick={(e) => handleLinkClick(e, link)}
                  initial={{ opacity: 0, y: 12 }}
                  animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                  transition={t(0.4, 0.1 + i * 0.05)}
                >
                  {link.label}
                </motion.a>
              ))}
            </nav>
            {/* Phones only (SiteNav.module.css hides it elsewhere): phone +
                email as a second line in the lip, so they're on screen from
                the start and stay there while scrolling (per request).
                Desktop shows the same details in Header.js's banner. */}
            <motion.div
              className={styles.tabContact}
              initial={{ opacity: 0, y: 8 }}
              animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
              transition={t(0.4, 0.35)}
            >
              <a href="tel:+18136080788" className={styles.tabContactLink}>
                <PhoneGlyph />
                (813) 608-0788
              </a>
              <span className={styles.tabContactDot} aria-hidden="true">·</span>
              <a href="mailto:Moveurbull@gmail.com" className={styles.tabContactLink}>
                <MailGlyph />
                Moveurbull@gmail.com
              </a>
            </motion.div>
            </div>

            {/* Mobile-only hamburger (desktop hides this — see the
                bookBtn/links/contactBubble media query below) — not
                covered by the brief's own list (Book Now/links/contact)
                since those don't render on mobile at all, but it's the
                one visible nav element there, so it gets the same kind
                of simple fade+rise rather than popping in unanimated. */}
            <motion.button
              type="button"
              className={styles.menuToggle}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((v) => !v)}
              initial={{ opacity: 0, y: 8 }}
              animate={show ? { opacity: 1, y: 0 } : { opacity: 0, y: 8 }}
              transition={t(0.5, 0.15)}
            >
              <span className={`${styles.menuBar} ${menuOpen ? styles.menuBarOpenTop : ""}`} />
              <span className={`${styles.menuBar} ${menuOpen ? styles.menuBarOpenHide : ""}`} />
              <span className={`${styles.menuBar} ${menuOpen ? styles.menuBarOpenBottom : ""}`} />
            </motion.button>
          </div>

          {menuOpen && (
            <div className={styles.mobilePanel}>
              {LINKS.map((link) => (
                <a key={link.label} href={link.href} className={styles.mobileLink} onClick={(e) => handleLinkClick(e, link)}>
                  {link.label}
                </a>
              ))}
              <div className={styles.mobileContactRow}>
                <a href="tel:+18136080788" className={styles.contactItem}>(813) 608-0788</a>
                <a href="mailto:Moveurbull@gmail.com" className={styles.contactItem}>Moveurbull@gmail.com</a>
              </div>
              <button type="button" className={styles.mobileBookBtn} onClick={handleBook}>
                Book Now
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
