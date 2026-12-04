"use client";
import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";

export default function HeroProcess() {
  const [showProcess, setShowProcess] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowProcess(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  return (
    <AnimatePresence>
      {showProcess && (
        <motion.div
          style={styles.processCloud}
          variants={{ 
            hidden: { scale: 0.8, opacity: 0 }, 
            visible: { scale: 1, opacity: 1, transition: { type: "spring", damping: 15 } } 
          }}
          initial="hidden"
          animate="visible"
          exit="hidden"
        >
          <h3 style={{ fontSize: "22px", fontWeight: "900", color: "#12261d", margin: "0 0 15px 0", textTransform: "uppercase", textAlign: "center" }}>
            How We MOVE
          </h3>

          <div style={{ fontSize: "14px", color: "#333", lineHeight: "1.4", textAlign: "left", display: "flex", flexDirection: "column", gap: "12px", marginBottom: "20px" }}>
            <div style={{ background: "#f3eadb", padding: "10px", borderRadius: "8px", borderLeft: "4px solid #d4a017" }}>
              <strong>💪 Labor-Only:</strong> We bring the muscle and dollies. You provide the truck!
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
              <span style={{ fontSize: "16px" }}>🚚</span>
              <span><strong>1. Get a Truck:</strong> Rent your preferred U-Haul, pod, or vehicle.</span>
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
              <span style={{ fontSize: "16px" }}>⏱️</span>
              <span><strong>2. Book Us:</strong> Estimate your hours ($55/mover/hr, 2-hr min).</span>
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
              <span style={{ fontSize: "16px" }}>📦</span>
              <span><strong>3. We Hustle:</strong> We safely lift, load, and pack your truck tight.</span>
            </div>
            <div style={{ display: "flex", gap: "10px", alignItems: "flex-start" }}>
              <span style={{ fontSize: "16px" }}>💳</span>
              <span><strong>4. Fair Pay:</strong> The clock stops when we finish. Pay exact time worked!</span>
            </div>
          </div>

          <button onClick={() => setShowProcess(false)} style={styles.gotItButton}>
            Got it! Let's Book
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

const styles = {
  processCloud: {
    position: "absolute",
    top: "150px",      
    left: "700px",     
    width: "350px",    
    padding: "30px",
    background: "white",
    border: "4px solid #d4a017",
    borderRadius: "50px",
    color: "#12261d",
    zIndex: 25,
    boxShadow: "0 20px 40px rgba(0,0,0,0.3)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center"
  },
  gotItButton: {
    background: "#0f3d2e",
    color: "#fff",
    border: "none",
    padding: "14px 30px",
    borderRadius: "30px",
    fontWeight: "800",
    cursor: "pointer",
    fontSize: "17px",
    boxShadow: "0 4px 10px rgba(0,0,0,0.2)"
  }
};