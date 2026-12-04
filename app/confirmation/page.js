// /confirmation — a Server Component (no "use client").
//
// The URL-driven details live in <ConfirmationContent>, the only component
// that calls useSearchParams(). It's wrapped in <Suspense> here, so Next.js
// can still prerender this page: the static HTML carries the branded
// loading fallback below, and the details render once the browser has the
// URL. Without the boundary, `next build` fails with "useSearchParams()
// should be wrapped in a suspense boundary at page /confirmation".
import { Suspense } from "react";
import Image from "next/image";
import ConfirmationContent from "./ConfirmationContent";
import styles from "./confirmation.module.css";

export const metadata = {
  title: "Booking Confirmed | MoveUrBull",
};

// Branded loading state (also what the prerendered HTML shows).
function ConfirmationLoading() {
  return (
    <div className={styles.card} role="status" aria-live="polite">
      <Image src="/logo.png" width={84} height={84} alt="MoveUrBull" className={styles.logo} priority />
      <span className={styles.spinner} aria-hidden="true" />
      <p className={styles.loadingText}>Loading your booking details…</p>
    </div>
  );
}

export default function ConfirmationPage() {
  return (
    <main className={styles.page}>
      <Suspense fallback={<ConfirmationLoading />}>
        <ConfirmationContent />
      </Suspense>
    </main>
  );
}
