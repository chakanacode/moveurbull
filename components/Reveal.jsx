"use client";
import { motion } from "framer-motion";
import usePrefersReducedMotion from "../lib/usePrefersReducedMotion";

// Shared scroll-reveal primitives for the premium-redesign pass. Every
// section built from here on wraps its entrance animation in one of these
// instead of hand-rolling its own whileInView/variants — the single place
// "respect prefers-reduced-motion" lives for all of it: when motion is
// reduced, each of these renders a plain element with no initial/animate
// props at all (not just a zeroed-out transition), so there's nothing to
// skip or race.
const EASE = [0.22, 1, 0.36, 1];

// A single element that fades/rises in once it scrolls into view. `scale`
// is optional — pass it (e.g. 0.96) to also animate scale -> 1 alongside
// opacity/y, for elements that want a slightly punchier entrance (the
// hero CTAs use this).
export function Reveal({ as = "div", children, className, delay = 0, y = 24, scale, duration = 0.5, once = true, ...rest }) {
  const reduced = usePrefersReducedMotion();
  if (reduced) {
    const Plain = as;
    return (
      <Plain className={className} {...rest}>
        {children}
      </Plain>
    );
  }
  const Tag = motion[as] || motion.div;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y, ...(scale !== undefined ? { scale } : null) }}
      whileInView={{ opacity: 1, y: 0, ...(scale !== undefined ? { scale: 1 } : null) }}
      viewport={{ once, margin: "-80px" }}
      transition={{ duration, delay, ease: EASE }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

// Same shape as Reveal, but fires on MOUNT (initial -> animate) instead
// of on scroll (whileInView) — for content that's already in view at
// load (the hero), so there's no IntersectionObserver round-trip before
// the `delay` below even starts counting. Reveal itself stays
// whileInView-based for below-the-fold sections, where that's the whole
// point.
export function MountReveal({ as = "div", children, className, delay = 0, y = 24, scale, duration = 0.5, ...rest }) {
  const reduced = usePrefersReducedMotion();
  if (reduced) {
    const Plain = as;
    return (
      <Plain className={className} {...rest}>
        {children}
      </Plain>
    );
  }
  const Tag = motion[as] || motion.div;
  return (
    <Tag
      className={className}
      initial={{ opacity: 0, y, ...(scale !== undefined ? { scale } : null) }}
      animate={{ opacity: 1, y: 0, ...(scale !== undefined ? { scale: 1 } : null) }}
      transition={{ duration, delay, ease: EASE }}
      {...rest}
    >
      {children}
    </Tag>
  );
}

const containerVariants = {
  hidden: {},
  visible: { transition: { staggerChildren: 0.08, delayChildren: 0.05 } },
};
const itemVariants = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.5, ease: EASE } },
};

// Wrap a grid/list in RevealGroup, wrap each direct child in RevealItem —
// the group triggers once in view and staggers its items' entrance.
export function RevealGroup({ as = "div", children, className, once = true, ...rest }) {
  const reduced = usePrefersReducedMotion();
  if (reduced) {
    const Plain = as;
    return (
      <Plain className={className} {...rest}>
        {children}
      </Plain>
    );
  }
  const Tag = motion[as] || motion.div;
  return (
    <Tag
      className={className}
      initial="hidden"
      whileInView="visible"
      viewport={{ once, margin: "-80px" }}
      variants={containerVariants}
      {...rest}
    >
      {children}
    </Tag>
  );
}

export function RevealItem({ as = "div", children, className, ...rest }) {
  const reduced = usePrefersReducedMotion();
  if (reduced) {
    const Plain = as;
    return (
      <Plain className={className} {...rest}>
        {children}
      </Plain>
    );
  }
  const Tag = motion[as] || motion.div;
  return (
    <Tag className={className} variants={itemVariants} {...rest}>
      {children}
    </Tag>
  );
}
