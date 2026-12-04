"use client";
// components/Homepage.jsx — premium redesign pass (see the "COMPLETE
// PREMIUM WEBSITE REDESIGN" brief). Structure: SiteNav (sticky, mounted
// here above the hero — Header.js still renders the logo banner above
// that), Hero (its own embedded rating panel + review carousel), a slim
// trust strip (TrustBadges), an inline booking panel (reused for Book/
// Edit/Meet The Movers, same mechanism the previous version used), How It
// Works, Customer Reviews, Why MoveUrBull, a Final CTA, and SiteFooter.
// BullSpeechAnimation (the old animated speech-bubble intro) and
// HeroProcess.jsx (the old standalone "How We Move" popup) are
// deliberately not used here as components — HeroProcess.jsx's own
// content lives inline in the How It Works section below instead
// (restyled into this page's card grid, not its own old popup
// presentation — see that section's own comment), behind no animation or
// click, always visible. Neither file was deleted, in case either is
// wanted back as-is.

import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import Image from 'next/image'
import Link from 'next/link'
import styles from './Homepage.module.css'
import SiteFooter from './SiteFooter'
import SiteNav from './SiteNav'
import ReviewCarousel from './ReviewCarousel'
import RatingBadge from './RatingBadge'
import BookingForm from './BookingForm'
import SuccessScreen from './SuccessScreen'
import EditMovePanel from './EditMovePanel'
import MeetTheMoversPanel from './MeetTheMoversPanel'
import usePrefersReducedMotion from '../lib/usePrefersReducedMotion'
import MoveJourney from './MoveJourney'
import { CheckIcon } from './Icons'

// Matches components/Reveal.jsx's own EASE constant — kept local here too
// since the hero's CTA buttons are hand-rolled motion elements (see their
// own comment on why) rather than going through that shared component.
const HERO_EASE = [0.22, 1, 0.36, 1]

// Hero booking CTA ("Click here / Book now"): a clean gold button drawn in
// CSS (replaced the beveled click.png artwork in the premium refinement),
// directly under the headline. framer-motion handles the entrance (last in
// the hero sequence) and the press; the hover lift is CSS.
function HeroClickBox({ onBook, reduced }) {
  const face = (
    <span className={styles.heroBoxFace}>
      <span className={styles.heroBoxLine1}>Click Here</span>
      <span className={styles.heroBoxLine2}>Book Now</span>
    </span>
  )

  if (reduced) {
    return (
      <button type="button" className={styles.heroBoxBtn} onClick={onBook}>
        {face}
      </button>
    )
  }

  return (
    <motion.button
      type="button"
      className={styles.heroBoxBtn}
      onClick={onBook}
      initial={{ opacity: 0, y: 24, scale: 0.94 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      // Last in the entrance order — after the bull + checklist (and its
      // gold checks/sub-lines, done ~3.7s) land.
      transition={{ duration: 0.6, delay: 3.55, ease: HERO_EASE }}
      whileTap={{ scale: 0.97, y: 2, transition: { type: 'spring', stiffness: 600, damping: 30 } }}
    >
      {face}
    </motion.button>
  )
}

export default function Homepage() {
  // Which inline panel is open under the booking anchor — null, 'book',
  // 'edit', or 'movers'. Same three-destination mechanism the previous
  // homepage used (EditMovePanel/MeetTheMoversPanel/BookingForm all still
  // take the same `embedded` prop their standalone routes use).
  const [activeTab, setActiveTab] = useState(null)
  const [bookingData, setBookingData] = useState(null)
  // Email handed to the Edit Move panel by the post-booking "View my
  // booking" button (empty otherwise).
  const [editPrefillEmail, setEditPrefillEmail] = useState('')
  const bookingAnchorRef = useRef(null)
  const heroReducedMotion = usePrefersReducedMotion()

  // The reviews band (5.0 card, "What Our Clients Say", the review cards)
  // pops in right after the hero's CLICK HERE / BOOK NOW lands (it starts
  // at 3.55s and takes 0.6s). Until then .reviewsPending keeps it hidden;
  // the pop itself is CSS transitions, skipped for reduced motion.
  const [reviewsIn, setReviewsIn] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setReviewsIn(true), 4050)
    return () => clearTimeout(t)
  }, [])


  // At the very top of the page the bull sits above the sticky logo header
  // (it rises over it); once you scroll, the header covers it as usual.
  useEffect(() => {
    const lift = () => {
      const col = heroRef.current?.querySelector('[data-bull-col]')
      col?.classList.toggle(styles.heroBullLifted, window.scrollY < 4)
    }
    lift()
    window.addEventListener('scroll', lift, { passive: true })
    return () => window.removeEventListener('scroll', lift)
  }, [])

  // Gold line at the hero's bottom edge follows the scroll (per request):
  // full width at the top of the page, shrinking toward the center as you
  // scroll down, gone at the very bottom, and growing back out on the way
  // up. Drives the --hero-line-scroll var read by .hero::after.
  // The gold line on top of the final CTA does the opposite: empty when it
  // first scrolls into view, filling out from the center to full width by
  // the bottom of the page (--final-line-scroll, read by .finalCta::before).
  const heroRef = useRef(null)
  const finalCtaRef = useRef(null)
  useEffect(() => {
    let raf = 0
    const update = () => {
      raf = 0
      const hero = heroRef.current
      if (!hero) return
      const vh = window.innerHeight
      const max = document.documentElement.scrollHeight - vh
      const progress = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
      hero.style.setProperty('--hero-line-scroll', String(1 - progress))

      const final = finalCtaRef.current
      if (final) {
        const lineTop = final.getBoundingClientRect().top
        // Where the line sits in the viewport once scrolled to the bottom.
        const lineTopAtEnd = lineTop + window.scrollY - max
        const span = vh - lineTopAtEnd
        const fill = span > 0 ? (vh - lineTop) / span : progress
        final.style.setProperty('--final-line-scroll', String(Math.min(1, Math.max(0, fill))))
      }
    }
    const onScroll = () => {
      if (!raf) raf = requestAnimationFrame(update)
    }
    update()
    window.addEventListener('scroll', onScroll, { passive: true })
    window.addEventListener('resize', onScroll)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('scroll', onScroll)
      window.removeEventListener('resize', onScroll)
    }
  }, [])

  // Closing the panel shrinks its row back to 0 height — if the visitor
  // had scrolled down to it, the browser clamps scrollY to fit the now-
  // shorter page, visibly yanking the viewport. Scrolling to the anchor
  // first keeps every close starting from the same stable spot.
  const openTab = (tab) => {
    setActiveTab(tab)
    requestAnimationFrame(() => {
      bookingAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    })
  }
  // Other pages link to /#book or /#edit (e.g. the reviews page's "Book
  // Your Move") — open that panel on arrival.
  useEffect(() => {
    const tab = { '#book': 'book', '#edit': 'edit' }[window.location.hash]
    if (!tab) return
    const t = setTimeout(() => openTab(tab), 0)
    return () => clearTimeout(t)
  }, [])

  const closeTab = () => {
    bookingAnchorRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    setActiveTab(null)
  }

  return (
    <main className={styles.mub}>
      <SiteNav onBook={() => openTab('book')} onEditMove={() => openTab('edit')} />

      {/* ===== HERO ===== */}
      {/* Clean two-column hero: copy + booking box on the left, the bull
          mascot in its own column on the right, standing on the hero's
          bottom edge (it never overlaps the trust bar below). Reviews live
          in their own section under the trust bar, not in here. */}
      <section ref={heroRef} className={styles.hero} aria-labelledby="hero-heading">
        <div className={styles.heroInner}>
          {/* LEFT: headline (one <h1>) */}
          <div className={styles.heroCopy}>
            <h1 id="hero-heading" className={styles.heroHeadline}>
              {heroReducedMotion ? (
                <span className={styles.heroHeadlineGold}>Moving?</span>
              ) : (
                <motion.span
                  className={styles.heroHeadlineGold}
                  initial={{ opacity: 0, x: '60vw' }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ x: { duration: 0.48, delay: 1.5, ease: HERO_EASE }, opacity: { duration: 0.2, delay: 1.5 } }}
                >
                  Moving?
                </motion.span>
              )}
              <span className={styles.heroRule} aria-hidden="true" />
              {heroReducedMotion ? (
                <span className={styles.heroHeadlineWhite}>We&apos;ll Handle the Bull</span>
              ) : (
                <motion.span
                  className={styles.heroHeadlineWhite}
                  initial={{ opacity: 0, x: '-60vw' }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ x: { duration: 0.48, delay: 1.8, ease: HERO_EASE }, opacity: { duration: 0.2, delay: 1.8 } }}
                >
                  We&apos;ll Handle the Bull
                </motion.span>
              )}
            </h1>
          </div>

          {/* MIDDLE: the primary booking button, right under the headline
              (inside the hero, visible on load). */}
          <div className={styles.heroCtaRow}>
            <HeroClickBox onBook={() => openTab('book')} reduced={heroReducedMotion} />
          </div>

          {/* Selling points, left column. */}
          <ul className={styles.heroChecks}>
            {[
              ['Insured professional labor only moving', 'Loading + Unloading'],
              ['Instant quote and booking', 'Click Book Now for your quote'],
              ['Consistent rate', 'Always $55 per mover per hour'],
            ].map(([title, sub]) => (
              <li key={title}>
                <CheckIcon />
                <span className={styles.heroCheckText}>
                  <span className={styles.heroCheckTitle}>{title}</span>
                  <span className={styles.heroCheckSub}>({sub})</span>
                </span>
              </li>
            ))}
          </ul>

          {/* RIGHT: the bull (links to /mover) */}
          <div className={styles.heroBullColumn} data-bull-col>
            <div className={styles.heroBullWrap}>
              <div className={styles.heroBullShape} aria-hidden="true" />
              <Link href="/mover" className={styles.heroBullBtn} aria-label="Mover portal">
                <Image
                  src="/bullrightrr.png"
                  alt=""
                  width={1132}
                  height={1390}
                  sizes="(max-width: 900px) 260px, 480px"
                  className={styles.heroBullImg}
                  priority
                />
              </Link>
            </div>
          </div>

          {/* Gold line across the full width. */}
          <div className={styles.heroDividerWrap}>
            <div className={styles.heroDivider} aria-hidden="true" />
          </div>
        </div>
      </section>

      {/* Light zone: reviews + booking panel + How We Move share one
          textured sage background (.lightZone) so the pattern runs
          continuously across them. */}
      <div className={styles.lightZone}>
      {/* Reviews, under the gold line (the only reviews block — same real
          data + rotating 3-card carousel). Nav/footer "Reviews" links
          (#reviews) land here. */}
      <section id="reviews" className={`${styles.reviewsBand} ${reviewsIn ? '' : styles.reviewsPending}`} aria-labelledby="reviews-heading">
        {/* Label centered under the line, "See All Reviews" to its right
            (narrower screens; on wide screens both sit in the rating box). */}
        <div className={styles.reviewsHeadRow}>
          {/* Wide screens: one centred box behind the BOOK NOW button and
              the label — rating on the left, See All Reviews on the right,
              the whole box a link to /reviews. The invisible copy of the
              label sizes the box's empty middle to match the real one. */}
          <div className={styles.reviewsRatingZone}>
            <RatingBadge middle={<span className={styles.reviewsBadge}>What Our Clients Say</span>} />
          </div>
          <h2 id="reviews-heading" className={styles.reviewsBadge}>What Our Clients Say</h2>
          <Link href="/reviews" className={styles.allReviewsBtn}>See All Reviews</Link>
        </div>
        <div className={styles.reviewsCarousel}>
          <ReviewCarousel dark showcase showRatingPanel={false} showCta={false} showDots={false} showArrows={false} popHidden={!reviewsIn} />
        </div>
      </section>

      {/* ===== INLINE BOOKING / EDIT / MEET-THE-MOVERS PANEL ===== */}
      {/* Right under the trust bar so the booking panel opens next to the
          hero's box CTA. Zero height while closed. */}
      <div ref={bookingAnchorRef} className={styles.bookingAnchor}>
        <AnimatePresence initial={false}>
          {activeTab && (
            <motion.div
              className={styles.tabPanelHeightWrap}
              initial={{ height: 0 }}
              animate={{ height: 'auto' }}
              exit={{ height: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <div className={styles.tabPanel}>
                <button type="button" className={styles.tabPanelClose} onClick={closeTab} aria-label="Close">
                  &times;
                </button>
                {activeTab === 'book' && (
                  bookingData
                    ? (
                      <SuccessScreen
                        data={bookingData}
                        embedded
                        // "View my booking": the existing email + code
                        // lookup (Edit Move), with their email filled in.
                        onViewBooking={() => {
                          setEditPrefillEmail(bookingData.form?.email || '')
                          openTab('edit')
                        }}
                        // "Return home": close the panel, back to the top.
                        onReturnHome={() => {
                          setBookingData(null)
                          setActiveTab(null)
                          window.scrollTo({ top: 0, behavior: 'smooth' })
                        }}
                      />
                    )
                    : (
                      <BookingForm onSuccess={setBookingData} />
                    )
                )}
                {activeTab === 'edit' && <EditMovePanel embedded initialEmail={editPrefillEmail} />}
                {activeTab === 'movers' && <MeetTheMoversPanel embedded />}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>



      {/* ===== HOW IT WORKS ===== */}
      {/* Content restored from the old standalone "How We Move" popup
          (components/HeroProcess.jsx, a speech-bubble that auto-appeared
          over the hero 2.5s after load — never deleted, just unused once
          its content first moved inline here) — per request, replacing
          this section's previous (different, invented) 3-step copy with
          that original 4-step content instead, restyled into this
          section's existing card grid/callout language rather than
          HeroProcess.jsx's own old absolute-positioned gold/cream speech
          bubble, which was tuned for a hero layout this page no longer
          has. HeroProcess.jsx itself is still untouched/unused, in case
          the popup presentation itself is ever wanted back verbatim. */}
      {/* Customer journey as a horizontal timeline (moved here from the
          hero's top-left card, per request). Nav "How We Move" and
          "Services" both land here. */}
      <section id="how-it-works" className={styles.howItWorks}>
        <span id="services" className={styles.anchorAlias} aria-hidden="true" />
        <div className={styles.sectionInner}>
          <MoveJourney horizontal />
        </div>
      </section>
      </div>


      {/* Bottom zone: final CTA + footer share one textured dark-green
          background (.bottomZone, same grid as the hero) so the lines run
          continuously to the bottom of the page. */}
      <div className={styles.bottomZone}>
      {/* ===== FINAL CTA ===== */}
      <section ref={finalCtaRef} className={styles.finalCta}>
        <div className={styles.sectionInner}>
          <h2 className={styles.finalCtaHeading}>Ready to Take the Bull Out of Moving?</h2>
          <p className={styles.finalCtaText}>Get your moving crew booked and leave the heavy lifting to us.</p>
          {/* How We Move (left) and Edit Your Move (right) flank the main
              Book Your Move button. */}
          <div className={styles.finalCtaActions}>
            <a href="#how-it-works" className={styles.finalCtaAltBtn}>How We Move</a>
            <button type="button" className={styles.finalCtaBtn} onClick={() => openTab('book')}>
              Book Your Move
            </button>
            <button type="button" className={styles.finalCtaAltBtn} onClick={() => openTab('edit')}>
              Edit Your Move
            </button>
          </div>
          <div className={styles.finalCtaContact}>
            <a href="tel:+18136080788">(813) 608-0788</a>
            <span aria-hidden="true">&middot;</span>
            <a href="mailto:Moveurbull@gmail.com">Moveurbull@gmail.com</a>
          </div>
        </div>
      </section>

      <SiteFooter />
      </div>
    </main>
  )
}
