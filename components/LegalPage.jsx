import Link from "next/link";
import styles from "./LegalPage.module.css";

// Shared shell for the two static legal pages linked from SiteFooter
// (Privacy Policy, Terms of Service) — both are plain informational
// content with no booking/account logic, so this just gives them the same
// premium card treatment as the rest of the redesigned site instead of
// each page restyling itself from scratch.
export default function LegalPage({ title, updated, children }) {
  return (
    <div className={styles.page}>
      <div className={styles.container}>
        <Link href="/" className={styles.backLink}>
          ← Back to MoveUrBull
        </Link>
        <h1 className={styles.title}>{title}</h1>
        {updated && <p className={styles.updated}>Last updated {updated}</p>}
        <div className={styles.card}>{children}</div>
      </div>
    </div>
  );
}
