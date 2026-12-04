"use client";
// "Your move, made simple" — the How We Move section: four short steps in
// a row (a vertical sequence on phones), a slim pricing strip under them,
// and a closing thank-you. `horizontal` is the homepage layout. Explanatory
// only: the real booking flow, customer move dashboard and the
// operator-controlled timer live elsewhere.
import styles from "./MoveJourney.module.css";
import { RevealGroup, RevealItem } from "./Reveal";
import { CUSTOMER_RATE } from "../lib/pricing";

const svg = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
};

// One line-icon style throughout.
const ClipboardIcon = () => (
  <svg {...svg}>
    <rect x="5" y="4" width="14" height="17" rx="2" />
    <path d="M9 4V3h6v1M9 10h6M9 14h6M9 18h3" />
  </svg>
);
const BoxIcon = () => (
  <svg {...svg}>
    <path d="M21 8 12 3 3 8v8l9 5 9-5V8Z" />
    <path d="m3 8 9 5 9-5M12 13v8" />
  </svg>
);
const TruckIcon = () => (
  <svg {...svg}>
    <path d="M3 6h11v10H3zM14 9h4l3 3v4h-7" />
    <circle cx="7" cy="17.5" r="1.8" />
    <circle cx="17" cy="17.5" r="1.8" />
  </svg>
);
const CardCheckIcon = () => (
  <svg {...svg}>
    <rect x="2.5" y="5" width="19" height="14" rx="2" />
    <path d="M2.5 9.5h19M13 15l2 2 4-4" />
  </svg>
);
const CheckIcon = () => (
  <svg {...svg}>
    <path d="m5 12.5 4.5 4.5L19 7.5" />
  </svg>
);
const StarIcon = () => (
  <svg {...svg} fill="currentColor" stroke="none">
    <path d="m12 2.8 2.8 5.8 6.3.9-4.6 4.4 1.1 6.3L12 17.2l-5.6 3 1.1-6.3L2.9 9.5l6.3-.9L12 2.8Z" />
  </svg>
);

const STEPS = [
  {
    icon: ClipboardIcon,
    title: "Book Your Move",
    text: ["Choose your number of movers, estimated hours, date, time, and address. Upload photos and provide details about your move."],
    label: "Booking confirmation sent",
  },
  {
    icon: BoxIcon,
    title: "Prepare for Move Day",
    text: [
      "We'll reach out 24 hours before your move to make sure everything is ready.",
      "Have your truck, container, POD, or anything needing to be loaded or unloaded ready to go.",
    ],
    label: "24-hour check-in",
  },
  {
    icon: TruckIcon,
    title: "Move Day",
    text: [
      "We'll notify you when your movers are on the way and when they arrive.",
      "Once work begins, your operator starts the official move timer.",
    ],
    label: "Live move updates",
    featured: true,
  },
  {
    icon: CardCheckIcon,
    title: "Complete & Pay",
    text: [
      "Once your move is finished, we'll send you a secure Stripe payment link.",
      "Review your final total, complete payment, and leave us a review.",
    ],
    label: "Secure payment & review",
  },
];

// Pricing strip under the four cards: the rate on the left, the three
// rules beside it (stacked on phones). Rate from lib/pricing, the same
// source the booking form and invoices use.
function RateBar() {
  return (
    <div className={styles.rateBar}>
      <div className={styles.rateMain}>
        <p className={styles.rateEyebrow}>Our moving rate</p>
        <p className={styles.rate}>
          <span className={styles.rateAmount}>${CUSTOMER_RATE}</span> per mover / hour
        </p>
      </div>
      <ul className={styles.rateRules}>
        <li>
          <CheckIcon />
          2-hour minimum per mover.
        </li>
        <li>
          <CheckIcon />
          <span>
            Additional time is rounded <strong>UP</strong> to the next 15-minute increment.
          </span>
        </li>
        <li>
          <CheckIcon />
          The hourly rate always remains ${CUSTOMER_RATE} per mover.
        </li>
      </ul>
    </div>
  );
}

export default function MoveJourney({ horizontal = false, showThanks = true }) {
  return (
    <div className={`${styles.journey} ${horizontal ? styles.horizontal : ""}`}>
      {/* Editorial heading: gold eyebrow, the condensed brand heading, a
          short gold accent rule and one supporting line. */}
      <div className={styles.headBox}>
        <p className={styles.eyebrow}>The MoveUrBull Process</p>
        <h2 className={styles.heading}>Your Move, Made Simple.</h2>
        <span className={styles.headAccent} aria-hidden="true" />
        <p className={styles.sub}>Four simple steps. We&apos;ll handle the rest.</p>
      </div>

      {/* Four equal cards, then the pricing strip under all four. */}
      <RevealGroup as="ol" className={styles.steps}>
        {STEPS.map((step, i) => (
          <RevealItem as="li" key={step.title} className={`${styles.step} ${step.featured ? styles.featured : ""}`}>
            <span className={styles.marker} aria-hidden="true">
              <step.icon />
            </span>
            <div className={styles.body}>
              <h3 className={styles.title}>
                <span className={styles.num}>
                  <span className={styles.srOnly}>Step </span>
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className={styles.titleText}>{step.title}</span>
              </h3>
              {step.text.map((t) => (
                <p key={t} className={styles.text}>
                  {t}
                </p>
              ))}
              <p className={styles.label}>
                <CheckIcon />
                {step.label}
              </p>
            </div>
          </RevealItem>
        ))}
      </RevealGroup>

      <RateBar />

      {showThanks && (
        <p className={styles.closing}>
          <span className={styles.closingIcon} aria-hidden="true">
            <StarIcon />
          </span>
          Thank you for moving with MoveUrBull!
        </p>
      )}
    </div>
  );
}
