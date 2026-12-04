"use client";
// components/MeetTheMoversPanel.jsx
//
// The team roster for /meet-the-movers, pulled out of that page so it can
// also be rendered inline (Homepage.jsx's "Meet The Movers" tab under the
// bull) without dragging along the standalone page's own full-viewport
// background/back-button chrome. `embedded` toggles between the two: false
// (default, used by app/meet-the-movers/page.jsx) keeps the original
// full-page look; true drops the outer background/min-height/back button.

import { useRouter } from "next/navigation";

const teamMembers = [
  {
    name: "Marcus 'The Anchor' Reed",
    role: "Lead Mover & Packing Specialist",
    experience: "4+ Years",
    bio: "Specializes in heavy furniture handling, tight stairwells, and secure truck stacking. Known for keeping moves fast and stress-free.",
    rating: "5.0 ★ (120+ Moves)"
  },
  {
    name: "Devon Vance",
    role: "Senior Muscle & Assembly Pro",
    experience: "3+ Years",
    bio: "Expert at disassembling complex bed frames, handling appliances, and maneuvering fragile glass items safely.",
    rating: "4.9 ★ (95+ Moves)"
  },
  {
    name: "Trey Jenkins",
    role: "Heavy Lifting Specialist",
    experience: "2+ Years",
    bio: "Fast, efficient, and careful. Trey brings energy and precision to every load and unload job.",
    rating: "5.0 ★ (80+ Moves)"
  }
];

export default function MeetTheMoversPanel({ embedded = false }) {
  const router = useRouter();

  const content = (
    <div style={embedded ? styles.embeddedContainer : styles.container}>
      {!embedded && (
        <button onClick={() => router.push("/")} style={styles.backButton}>
          ← Back to Booking
        </button>
      )}

      <h1 style={styles.title}>Meet UR Movers</h1>
      <p style={styles.subtitle}>
        Experienced, vetted, and background-checked movers ready to provide the muscle for your move.
      </p>

      <div style={styles.grid}>
        {teamMembers.map((mover, idx) => (
          <div key={idx} style={styles.card}>
            <div style={styles.avatarPlaceholder}>
              <span>🐂</span>
            </div>
            <h2 style={styles.moverName}>{mover.name}</h2>
            <div style={styles.roleTag}>{mover.role}</div>
            <div style={styles.ratingTag}>{mover.rating}</div>
            <p style={styles.bio}><strong>Experience:</strong> {mover.experience}</p>
            <p style={styles.bio}>{mover.bio}</p>
          </div>
        ))}
      </div>
    </div>
  );

  if (embedded) return content;

  return (
    <div style={styles.page}>
      {content}
    </div>
  );
}

const styles = {
  page: { background: "linear-gradient(to bottom, #0f3d2e, #1f5f46)", minHeight: "100vh", padding: "40px 20px", color: "#fff" },
  container: { maxWidth: "1000px", margin: "0 auto" },
  embeddedContainer: { maxWidth: "1000px", margin: "0 auto", color: "#fff" },
  backButton: { background: "#d4a017", color: "#0f3d2e", border: "none", padding: "10px 20px", borderRadius: "10px", fontWeight: "bold", cursor: "pointer", marginBottom: "20px" },
  title: { fontSize: "36px", color: "#f3eadb", textAlign: "center", marginBottom: "10px" },
  subtitle: { textAlign: "center", color: "#d4a017", fontSize: "16px", marginBottom: "40px" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))", gap: "20px" },
  card: { background: "#f3eadb", borderRadius: "20px", border: "3px solid #d4a017", padding: "25px", color: "#0f3d2e", display: "flex", flexDirection: "column", alignItems: "center", textAlign: "center" },
  avatarPlaceholder: { width: "80px", height: "80px", borderRadius: "50%", background: "#0f3d2e", display: "flex", alignItems: "center", justifyContent: "center", fontSize: "40px", marginBottom: "15px", border: "2px solid #d4a017" },
  moverName: { fontSize: "20px", margin: "5px 0", color: "#0f3d2e" },
  roleTag: { background: "#0f3d2e", color: "#fff", padding: "4px 12px", borderRadius: "12px", fontSize: "12px", fontWeight: "bold", marginBottom: "8px" },
  ratingTag: { color: "#d4a017", fontWeight: "800", fontSize: "14px", marginBottom: "12px" },
  bio: { fontSize: "14px", lineHeight: "1.5", margin: "5px 0" }
};
