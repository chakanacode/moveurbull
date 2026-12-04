"use client";
import Link from "next/link";
import styles from "./SiteFooter.module.css";

// Slim footer under the final CTA: copyright, the labor-only note and the
// legal links. The old link columns (Company / Manage / Contact) were
// removed per request; How We Move and Edit Your Move now sit as buttons
// beside the final CTA's "Book Your Move", and the phone/email are just
// above this bar.
export default function SiteFooter() {
  return (
    <footer className={styles.footer}>
      <div className={styles.inner}>
        <div className={styles.bottom}>
          <span>&copy; {new Date().getFullYear()} MoveUrBull LLC. All rights reserved.</span>
          <span>Labor-only moving service &mdash; customers provide their own truck or container.</span>
          <div className={styles.legalLinks}>
            <Link href="/privacy" className={styles.legalLink}>Privacy Policy</Link>
            <Link href="/terms" className={styles.legalLink}>Terms of Service</Link>
          </div>
        </div>
      </div>
    </footer>
  );
}
