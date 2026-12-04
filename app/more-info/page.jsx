"use client";
import { useRouter } from "next/navigation";
import { faqs } from "../../components/faqData";

export default function MoreInfo() {
  const router = useRouter();

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* position:relative/absolute instead of stacking in normal flow —
            per feedback, the button should sit beside the title, top-
            aligned with it, not above it with its own vertical slot (which
            is what was reading as dead space). Absolute keeps the button
            out of flow entirely so it can't push the title down or affect
            its centering. */}
        <div style={styles.headerRow}>
          <button onClick={() => router.push("/")} style={styles.backButton}>
            ← Back to Booking
          </button>

          <h1 style={styles.title}>More Info & FAQs</h1>
          <p style={styles.subtitle}>Everything you need to know before moving day.</p>
        </div>

        <div style={styles.contentBox}>
          {faqs.map((faq, idx) => (
            <div key={idx} style={styles.faqItem}>
              <h3 style={styles.question}>❓ {faq.q}</h3>
              <p style={styles.answer}>{faq.a}</p>
            </div>
          ))}

          <div style={styles.contactBanner}>
            <h3>Have additional questions?</h3>
            <p>Call or text us anytime at <strong>(813) 608-0788</strong> or email <strong>Moveurbull@gmail.com</strong></p>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  // Top padding cut way down (was 40px all around) — per feedback, too
  // much dead space between the header and "Back to Booking"/the title
  // below it.
  // Top padding cut further (was 12px) — per feedback, still dead space
  // above the header row.
  page: { background: "linear-gradient(to bottom, #0f3d2e, #1f5f46)", minHeight: "100vh", padding: "0 20px 40px", color: "#fff" },
  // Was 800px — read as a tall, narrow column with only 5 FAQs in it, per
  // feedback ("too long... make it much wider"). Wider box wraps each
  // answer onto fewer lines, which also shortens the box's overall height.
  container: { maxWidth: "1150px", margin: "0 auto" },
  // Holds the back button + title/subtitle together — position:relative so
  // .backButton (position:absolute below) anchors to THIS box, not the
  // page, and padding-top here is the only thing standing in for the old
  // page-level top padding now.
  headerRow: { position: "relative", paddingTop: "24px", marginBottom: "20px" },
  // Absolute + top:24px (matches headerRow's own paddingTop) puts the
  // button's top edge level with the title's top edge, sitting beside it
  // instead of stacked above it in its own row — per feedback ("aligned
  // with the top of more info").
  backButton: { position: "absolute", left: 0, top: "24px", background: "#d4a017", color: "#12261d", border: "none", padding: "10px 20px", borderRadius: "10px", fontWeight: "bold", cursor: "pointer" },
  title: { fontSize: "36px", color: "#f3eadb", textAlign: "center", marginBottom: "10px" },
  subtitle: { textAlign: "center", color: "#d4a017", fontSize: "16px", marginBottom: "0" },
  contentBox: { background: "#f3eadb", borderRadius: "20px", border: "4px solid #d4a017", padding: "30px", color: "#12261d" },
  faqItem: { borderBottom: "2px dashed rgba(32, 157, 80, 0.2)", paddingBottom: "18px", marginBottom: "18px" },
  question: { fontSize: "18px", margin: "0 0 8px 0", color: "#12261d" },
  answer: { fontSize: "15px", margin: 0, lineHeight: "1.6", color: "#12261d", fontWeight: "600" },
  contactBanner: { marginTop: "25px", background: "#0f3d2e", color: "#f3eadb", padding: "20px", borderRadius: "12px", textAlign: "center", border: "2px solid #d4a017" }
};