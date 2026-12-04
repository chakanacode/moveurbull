"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion, AnimatePresence } from "framer-motion";

export default function Sidebar() {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const [showProcess, setShowProcess] = useState(true); 
  const router = useRouter();

  const styles = {
    leftMenuBox: { 
      position: "fixed", 
      top: 0,
      left: 0,
      width: "270px",
      height: "100vh",
      background: "#0f3d2e", // Dark green to match your theme
      borderRight: "4px solid #d4a017",
      zIndex: 100,
      paddingTop: "60px"
    },
    menuButton: { 
      display: "block",
      width: "100%",
      padding: "15px 20px",
      background: "transparent",
      border: "none",
      color: "#d4a017",
      fontSize: "18px",
      fontWeight: "bold",
      textAlign: "left",
      cursor: "pointer"
    },
    menuDivider: { height: "1px", background: "#1f5f46", margin: "0 20px" },
    
    /* --- BULL & BUBBLE POSITIONING --- */
    hero: { 
      position: "absolute", 
      bottom: "50px", 
      right: "-120px", // Pushes the bull out to the right of the sidebar
      zIndex: 110 
    },
    heroBull: { width: "150px" },
    bubbleDot1: { position: "absolute", top: "-20px", right: "20px", width: "10px", height: "10px", background: "white", borderRadius: "50%" },
    bubbleDot2: { position: "absolute", top: "-40px", right: "40px", width: "15px", height: "15px", background: "white", borderRadius: "50%" },
    bubbleDot3: { position: "absolute", top: "-70px", right: "70px", width: "20px", height: "20px", background: "white", borderRadius: "50%" },
    bubbleDot4: { position: "absolute", top: "-110px", right: "110px", width: "30px", height: "30px", background: "white", borderRadius: "50%" }
  };

  return (
    <>
      {/* --- LEFT MENU BOX --- */}
      <motion.div 
        initial={false}
        animate={{ x: isMenuOpen ? 0 : -270 }} 
        transition={{ type: "spring", stiffness: 300, damping: 30 }}
        style={styles.leftMenuBox}
      >
        {/* --- TOGGLE BUTTON TAB --- */}
        <div 
          onClick={() => setIsMenuOpen(!isMenuOpen)}
          style={{
            position: "absolute",
            top: "50%",
            right: "-32px",
            transform: "translateY(-50%)",
            width: "30px",
            height: "70px",
            background: "#f3eadb",
            border: "4px solid #d4a017", 
            borderLeft: "none",
            borderRadius: "0 15px 15px 0",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            cursor: "pointer",
            color: "#12261d",
            fontWeight: "900",
            fontSize: "18px",
            boxShadow: "4px 0px 10px rgba(0,0,0,0.3)",
            zIndex: 99 
          }}
        >
          {isMenuOpen ? "◀" : "▶"}
        </div>

        {/* --- MENU ITEMS WITH NAVIGATION --- */}
        <button 
          style={styles.menuButton} 
          onClick={() => router.push('/edit-move')}
        >
          1. Edit Your Move
        </button>
        <div style={styles.menuDivider} />
        
        <button 
          style={styles.menuButton} 
          onClick={() => router.push('/meet-the-movers')}
        >
          2. Meet UR Movers
        </button>
        <div style={styles.menuDivider} />
        
        <button 
          style={styles.menuButton} 
          onClick={() => router.push('/mover')}
        >
          3. Become a Bull
        </button>
        <div style={styles.menuDivider} />
        
        <button 
          style={styles.menuButton} 
          onClick={() => router.push('/more-info')}
        >
          4. More Info
        </button>

        {/* --- MOVED ANIMATION / HERO SECTION --- */}
        <div style={styles.hero}>
          <div style={{ position: "relative" }}>
            <img src="/bull.png" style={styles.heroBull} alt="Bull Mascot" />
            
            <AnimatePresence>
              {showProcess && (
                <motion.div
                  initial="hidden"
                  animate="visible"
                  exit={{ 
                    opacity: [1, 1, 0], 
                    scale: [1, 1.05, 0.5], 
                    transition: { duration: 0.25, times: [0, 0.4, 1], ease: "easeIn" } 
                  }}
                  variants={{
                    hidden: {},
                    visible: {
                      transition: {
                        staggerChildren: 0.12, 
                      }
                    }
                  }}
                  style={{ position: 'absolute', top: 0, left: 0, zIndex: 20 }}
                >
                  <motion.div style={styles.bubbleDot1} variants={{ hidden: { scale: 0, opacity: 0 }, visible: { scale: 1, opacity: 1 } }} />
                  <motion.div style={styles.bubbleDot2} variants={{ hidden: { scale: 0, opacity: 0 }, visible: { scale: 1, opacity: 1 } }} />
                  <motion.div style={styles.bubbleDot3} variants={{ hidden: { scale: 0, opacity: 0 }, visible: { scale: 1, opacity: 1 } }} />
                  <motion.div style={styles.bubbleDot4} variants={{ hidden: { scale: 0, opacity: 0 }, visible: { scale: 1, opacity: 1 } }} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </motion.div>
    </>
  );
}