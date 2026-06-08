"use client";
import { supabase } from '@/lib/supabase'; // <-- 1. Import Supabase here
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { formatDistanceToNow } from 'date-fns';

const fallbackReviews = [
  { text: "They were amazing and nice! Thought it would take hours and they finished in a hour. They were so careful and made sure everything was packed perfectly and placed exactly where I wanted it." },
  { text: "They were quick and showed up on a very short notice for an unbeatable price! They moved my furniture up stairs and were incredibly professional throughout the whole process without a single scratch." },
  { text: "Good crew, fast work, low prices. I will definitely be using them again for my next move and recommending them to all my friends in the area." },
  { text: "Very professional moved me quickly packed my apt so nice n neat. Great packing skills they took their time and ensured that every piece of glass was wrapped safely." }
];

const useCountUp = (value, duration = 300) => {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    let start = display;
    let end = value;
    let startTime = null;
    const animate = (time) => {
      if (!startTime) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const current = Math.floor(start + (end - start) * progress);
      setDisplay(current);
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [value]);
  return display;
};

export default function Home() {
  const [reviews, setReviews] = useState([]);
  const [showProcess, setShowProcess] = useState(false);
  const [movers, setMovers] = useState(1);
  const [hours, setHours] = useState(2);
  const [booked, setBooked] = useState(false);
  const [showAddress2, setShowAddress2] = useState(false);
  const [form, setForm] = useState({
    firstName: "", lastName: "", phone: "", email: "",
    address: "", address2: "", date: "", time: "", notes: ""
  });

  const cmd = {
    googleWidth: "110px",
    googleTop: "0px",
    googleRight: "-5px",
    nameColor: "#0f3d2e",
    reviewTextColor: "#0f3d2e",
    starColor: "#d4a017",
    cardWidth: "340px",
    gapBetweenCards: "15px"
  };

  const pricePerHour = 55;
  const total = movers * hours * pricePerHour;
  const animatedTotal = useCountUp(total);

  const formatPhone = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 10);
    if (digits.length < 4) return digits;
    if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  const times = [
    { label: "8:00 AM", value: "08:00:00" }, { label: "9:00 AM", value: "09:00:00" },
    { label: "10:00 AM", value: "10:00:00" }, { label: "11:00 AM", value: "11:00:00" },
    { label: "12:00 PM", value: "12:00:00" }, { label: "1:00 PM", value: "13:00:00" },
    { label: "2:00 PM", value: "14:00:00" }, { label: "3:00 PM", value: "15:00:00" },
    { label: "4:00 PM", value: "16:00:00" }, { label: "5:00 PM", value: "17:00:00" },
    { label: "6:00 PM", value: "18:00:00" },
  ];

  useEffect(() => {
    const timer = setTimeout(() => {
      setShowProcess(true);
    }, 2500);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    const fetchReviews = async () => {
      try {
        const res = await fetch("/api/reviews");
        const data = await res.json();
        setReviews(data.success && data.reviews?.length > 0 ? data.reviews : fallbackReviews);
      } catch (err) { setReviews(fallbackReviews); }
    };
    fetchReviews();
  }, []);

  // 2. Put the Supabase bookMove function INSIDE the Home component
  const bookMove = async () => {
    if (!form.firstName || !form.lastName || !form.phone || !form.email || !form.address || !form.date || !form.time) {
      alert("Please fill in all required fields.");
      return;
    }

    try {
      const { data, error } = await supabase
        .from('jobs')
        .insert([
          {
            first_name: form.firstName,
            last_name: form.lastName,
            phone: form.phone,
            email: form.email,
            address: form.address,
            second_address: form.address2,
            date: form.date,
            time: form.time,
            movers_needed: movers,
            hours: hours,
            customer_price_per_hour: pricePerHour, 
            notes: form.notes
          }
        ]);

      if (error) {
        throw error;
      }

      setBooked(true);

    } catch (error) {
      console.error("Error inserting into Supabase:", error);
      alert("There was an error booking your move. Please try again.");
    }
  };
if (booked) {
    return (
      <div style={styles.page}>
        <div style={styles.backgroundLayer}>
          {/* Added padding to clear the header and position the card nicely */}
          <div style={{ ...styles.wrapper, paddingTop: "80px", paddingBottom: "80px" }}>
            <div style={styles.right}>
              
              <div style={{ textAlign: "center", marginBottom: "25px" }}>
                <h1 style={styles.confirmTitle}>🎉 Move Booked!</h1>
                <p style={{ color: "#0B3D2E", fontSize: "18px", fontWeight: "600" }}>
                  Thank you, {form.firstName}! Your move has been successfully scheduled.
                </p>
              </div>

              <div style={styles.confirmDetailsBox}>
                <h3 style={styles.sectionTitle}>Booking Details</h3>
                
                <div style={styles.detailRow}>
                  <span style={styles.detailLabel}>Date & Time:</span>
                  <span style={styles.detailValue}>
                    {form.date} at {times.find(t => t.value === form.time)?.label || form.time}
                  </span>
                </div>
                
                <div style={styles.detailRow}>
                  <span style={styles.detailLabel}>Starting Location:</span>
                  <span style={styles.detailValue}>{form.address}</span>
                </div>
                
                {form.address2 && (
                  <div style={styles.detailRow}>
                    <span style={styles.detailLabel}>Second Location:</span>
                    <span style={styles.detailValue}>{form.address2}</span>
                  </div>
                )}

                <div style={styles.detailRow}>
                  <span style={styles.detailLabel}>Contact Info:</span>
                  <span style={styles.detailValue}>{form.phone}<br/>{form.email}</span>
                </div>

                {form.notes && (
                  <div style={styles.detailRow}>
                    <span style={styles.detailLabel}>Additional Notes:</span>
                    <span style={styles.detailValue}>{form.notes}</span>
                  </div>
                )}
                
                <hr style={{ borderTop: "2px dashed rgba(212, 160, 23, 0.5)", borderBottom: "none", margin: "15px 0" }} />

                <div style={styles.detailRow}>
                  <span style={styles.detailLabel}>Crew & Duration:</span>
                  <span style={styles.detailValue}>{movers} Movers for {hours} Hours</span>
                </div>

                <div style={{ ...styles.detailRow, borderBottom: "none", marginTop: "10px" }}>
                  <span style={{ ...styles.detailLabel, fontSize: "20px" }}>Total Cost:</span>
                  <span style={{ ...styles.detailValue, fontSize: "24px", color: "#0f3d2e", fontWeight: "900" }}>
                    ${total}
                  </span>
                </div>

              </div>
              
              <button 
                onClick={() => window.location.reload()} 
                style={{ ...styles.button, marginTop: "25px" }}
              >
                Return Home
              </button>
              
            </div>
          </div>
        </div>
      </div>
    );
  }
  return (
    <div style={styles.page}>
      <div style={styles.backgroundLayer}>
        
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
      {/* Sequential Pop-up Dots (1 through 4) */}
      <motion.div style={styles.bubbleDot1} variants={{ hidden: { scale: 0, opacity: 0 }, visible: { scale: 1, opacity: 1 } }} />
      <motion.div style={styles.bubbleDot2} variants={{ hidden: { scale: 0, opacity: 0 }, visible: { scale: 1, opacity: 1 } }} />
      <motion.div style={styles.bubbleDot3} variants={{ hidden: { scale: 0, opacity: 0 }, visible: { scale: 1, opacity: 1 } }} />
      <motion.div style={styles.bubbleDot4} variants={{ hidden: { scale: 0, opacity: 0 }, visible: { scale: 1, opacity: 1 } }} />

      {/* Main Cloud Box (10) popping up at the end */}
      <motion.div 
        style={styles.processCloud} 
        variants={{ 
          hidden: { scale: 0.8, opacity: 0 }, 
          visible: { scale: 1, opacity: 1, transition: { type: "spring", damping: 15 } } 
        }}
      >
                    <h2 style={{ margin: "0 0 10px 0", color: "#0f3d2e", fontSize: '24px' }}>How It Works</h2>
                    <div style={styles.processText}>
                      <p>1. <strong>You Rent the Truck:</strong> Pick up your U-Haul, Penske, or Enterprise vehicle.</p>
                      <p>2. <strong>We Provide the Muscle:</strong> Our expert team arrives ready to load or unload with precision.</p>
                      <p>3. <strong>Heavy Lifting Made Easy:</strong> We handle the furniture, appliances, and boxes while you stay stress-free.</p>
                      <p>4. <strong>Efficiency & Care:</strong> We pack the truck tight to maximize space and ensure everything is secure.</p>
                    </div>
                    <button 
                      onClick={() => setShowProcess(false)} 
                      style={styles.gotItButton}
                    >
                      Got it! Let's Book
                   </button>
                  </motion.div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
        <div style={styles.wrapper}>
          <div style={styles.right}>
            <div style={styles.section}>
              <h3 style={styles.sectionTitle}>Movers</h3>
              <div style={styles.selectorWrap}>
                <motion.div
                  layoutId="selectorMover"
                  style={{ ...styles.slider, left: `calc(${(movers - 1) * 20}% + 6px)` }}
                />
                {[1, 2, 3, 4, 5].map((num) => (
                  <div key={num} onClick={() => setMovers(num)} style={{ ...styles.selectorItem, color: movers === num ? "#fff" : "#0B3D2E" }}>
                    {num}
                  </div>
                ))}
              </div>
            </div>

            <div style={styles.section}>
              <h3 style={styles.sectionTitle}>Hours</h3>
              <div style={styles.selectorWrap}>
                <motion.div
                  layoutId="selectorHours"
                  style={{ ...styles.slider, left: `calc(${(hours - 2) * 20}% + 6px)` }}
                />
                {[2, 3, 4, 5, 6].map((num) => (
                  <div key={num} onClick={() => setHours(num)} style={{ ...styles.selectorItem, color: hours === num ? "#fff" : "#0B3D2E" }}>
                    {num}
                  </div>
                ))}
              </div>
            </div>

            <div style={{ margin: "10px 0 20px", padding: "14px 18px", background: "#f3eadb", borderRadius: 12, border: "2px solid #d4a017" }}>
              <div style={{ fontSize: 15, color: "#0f3d2e", opacity: 0.8 }}>
                <strong>{movers}</strong> Movers × <strong>{hours}</strong> Hrs × $55
              </div>
              <div style={{ fontSize: 34, fontWeight: 800, color: "#0f3d2e", marginTop: 4 }}>
                ${animatedTotal}
                <span style={{ fontSize: 16, marginLeft: 8, opacity: 0.7 }}>Total</span>
              </div>
            </div>

            <div style={styles.formGrid}>
              <input placeholder="First Name" style={styles.input} onChange={(e)=>setForm({...form, firstName:e.target.value})} />
              <input placeholder="Last Name" style={styles.input} onChange={(e)=>setForm({...form, lastName:e.target.value})} />
              <input placeholder="Phone" style={styles.input} value={form.phone} onChange={(e) => setForm({ ...form, phone: formatPhone(e.target.value) })} />
              <input placeholder="Email" style={styles.input} onChange={(e)=>setForm({...form, email:e.target.value})} />

              <div style={styles.addressWrapper}>
                <input placeholder="Address" style={{ ...styles.input, flex: 1 }} onChange={(e)=>setForm({...form, address:e.target.value})} />
                <button 
                  type="button" 
                  style={styles.addButton} 
                  onClick={() => setShowAddress2(!showAddress2)}
                  title="Add additional address"
                >
                  {showAddress2 ? "-" : "+"}
                </button>
              </div>

              {showAddress2 && (
                <div style={{ gridColumn: "span 4" }}>
                  <input placeholder="Second Location (optional)" style={styles.inputSpan4} onChange={(e)=>setForm({...form, address2:e.target.value})} />
                </div>
              )}

              <input type="date" style={styles.input} onChange={(e)=>setForm({...form, date:e.target.value})} />
              <select style={styles.input} onChange={(e)=>setForm({...form, time:e.target.value})}>
                <option value="">Select Time</option>
                {times.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>
              <input placeholder="More info (optional)" style={styles.inputSpan2} onChange={(e)=>setForm({...form, notes:e.target.value})} />

              <button onClick={bookMove} style={styles.button}>Confirm Booking - ${animatedTotal}</button>
            </div>
          </div>
        </div>

        <div style={{ width: "100%", overflow: "hidden", padding: "60px 0 40px" }}>
          <motion.div
            animate={{ x: ["-50%", "0%"] }} 
            transition={{ repeat: Infinity, ease: "linear", duration: 120 }} 
            style={{ display: "flex", gap: cmd.gapBetweenCards, width: "max-content" }}
          >
            {[...reviews, ...reviews, ...reviews, ...reviews].map((r, i) => (
              <div
                key={i}
                style={{
                  background: "rgba(255, 255, 255, 0.98)",
                  padding: "18px",
                  borderRadius: "20px",
                  boxShadow: "0 12px 30px rgba(0,0,0,0.15)",
                  width: cmd.cardWidth,
                  minHeight: "180px", 
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between", 
                  flexShrink: 0,
                  whiteSpace: "normal",
                  border: "1px solid #d4a017"
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
                  <div style={{ flex: 1 }}>
                    <strong style={{ fontSize: "15px", color: cmd.nameColor, display: "block" }}>
                      {r.author_name || "Happy Customer"}
                    </strong>
                    <div style={{ display: "flex", alignItems: "center", gap: "6px", marginTop: "2px" }}>
                      <span style={{ color: cmd.starColor, fontSize: "16px" }}>★★★★★</span>
                    </div>
                  </div>
                  <img 
                    src="/google review logo.webp" 
                    alt="Google" 
                    style={{ width: cmd.googleWidth, height: "auto" }} 
                  />
                </div>
                <div style={{ flexGrow: 1, display: "flex", alignItems: "center", marginTop: "10px" }}>
                  <div style={{ fontStyle: "italic", fontSize: "14px", lineHeight: "1.4", fontWeight: "700", color: cmd.reviewTextColor }}>
                    "{r.text}"
                  </div>
                </div>
              </div>
            ))}
          </motion.div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  selectorWrap: { position: "relative", display: "grid", gridTemplateColumns: "repeat(5, 1fr)", background: "#f3eadb", borderRadius: 16, padding: 6, marginTop: 10, border: "2px solid #0B3D2E" },
  selectorItem: { height: 65, display: "flex", alignItems: "center", justifyContent: "center", fontWeight: 800, fontSize: 18, cursor: "pointer", zIndex: 2, transition: "all 0.2s ease" },
  slider: { position: "absolute", top: 6, height: "calc(100% - 12px)", width: "calc(20% - 6px)", background: "linear-gradient(135deg, #0B3D2E, #145A43)", borderRadius: 12, zIndex: 1, boxShadow: "0 6px 14px rgba(0,0,0,0.25)" },
  page: { background: "#0f3d2e", minHeight: "100vh" },
  backgroundLayer: { background: "linear-gradient(to bottom, #0f3d2e, #1f5f46)", minHeight: "100vh" },
  confirmContainer: { maxWidth: "600px", margin: "100px auto", background: "#d0dee8", padding: "40px", borderRadius: "20px", textAlign: "center", border: "4px solid #d4a017" },
  confirmTitle: { color: "#0f3d2e", fontSize: "32px", marginBottom: "10px" },
  confirmText: { marginBottom: "20px" },
  wrapper: { maxWidth: "900px", margin: "0 auto", padding: "0 20px", marginTop: "-10px", position: "relative", zIndex: 2 },
  right: { background: "linear-gradient(to bottom, #e8e0d0, #d6cbb7)", padding: "50px 30px 30px", borderRadius: "30px", position: "relative", boxShadow: "0 20px 50px rgba(0,0,0,0.3)", border: "4px solid #d4a017" },
  sectionTitle: { textAlign: "center", fontSize: 18, fontWeight: 900, color: "#0B3D2E", letterSpacing: "1px", textTransform: "uppercase", marginBottom: 6 },
  section: { marginBottom: "15px" },
  
  formGrid: { display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "12px", marginTop: "15px" },
  input: { width: "100%", boxSizing: "border-box", padding: "14px", borderRadius: "10px", border: "2px solid #d4a017", background: "#ffffff", color: "#0B3D2E", fontWeight: 600, fontSize: "14px" },
  inputSpan2: { gridColumn: "span 2", width: "100%", boxSizing: "border-box", padding: "14px", borderRadius: "10px", border: "2px solid #d4a017", background: "#ffffff", color: "#0B3D2E", fontWeight: 600, fontSize: "14px" },
  inputSpan4: { gridColumn: "span 4", width: "100%", boxSizing: "border-box", padding: "14px", borderRadius: "10px", border: "2px solid #d4a017", background: "#ffffff", color: "#0B3D2E", fontWeight: 600, fontSize: "14px" },
  addressWrapper: { gridColumn: "span 4", display: "flex", gap: "12px" },
  addButton: { width: "50px", flexShrink: 0, borderRadius: "10px", background: "#0B3D2E", color: "#fff", border: "2px solid #d4a017", fontSize: "24px", fontWeight: "bold", cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", transition: "0.2s" },
  button: { gridColumn: "span 4", width: "100%", marginTop: "10px", padding: "18px", borderRadius: "10px", background: "#d4a017", color: "#0f3d2e", border: "2px solid #fff", fontWeight: "bold", cursor: "pointer", fontSize: "18px" },
  
  hero: { height: "260px", position: "relative", display: "flex", justifyContent: "center", alignItems: "flex-end" },
  heroBull: { width: "470px", zIndex: 3, position: "relative", bottom: "-40px", filter: "drop-shadow(0 15px 30px rgba(0,0,0,0.5))" },
  
  processCloud: {
    position: "absolute",
    top: "150px",      // Kept in exact same vertical spot
    left: "700px",     // Kept in exact same horizontal spot
    width: "350px",    // Reduced width to bring the right edge in and force the box taller
    padding: "30px",
    background: "white",
    border: "4px solid #d4a017",
    borderRadius: "50px",
    color: "#0f3d2e",
    zIndex: 25,
    boxShadow: "0 20px 40px rgba(0,0,0,0.3)",
    display: "flex",
    flexDirection: "column",
    alignItems: "center"
  },
  confirmDetailsBox: {
    background: "#f3eadb",
    padding: "25px",
    borderRadius: "16px",
    border: "2px solid #d4a017",
    boxShadow: "inset 0 2px 10px rgba(0,0,0,0.05)"
  },
  detailRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "flex-start",
    padding: "10px 0",
    borderBottom: "1px solid rgba(11, 61, 46, 0.15)",
    gap: "15px"
  },
  detailLabel: {
    color: "#0B3D2E",
    fontWeight: "800",
    fontSize: "16px",
    flexShrink: 0
  },
  detailValue: {
    color: "#1f5f46",
    fontWeight: "600",
    fontSize: "16px",
    textAlign: "right",
    wordBreak: "break-word",
    lineHeight: "1.4"
  },
  processText: {
    fontSize: "16px",
    textAlign: "left",
    lineHeight: "1.6",
    color: "#333",
    marginBottom: "20px"
  },
  gotItButton: {
    background: "#0B3D2E",
    color: "#fff",
    border: "none",
    padding: "14px 30px",
    borderRadius: "30px",
    fontWeight: "800",
    cursor: "pointer",
    fontSize: "17px",
    boxShadow: "0 4px 10px rgba(0,0,0,0.2)"
  },
  bubbleDot1: {
    position: "absolute",
    top: "170px",
    left: "350px",
    width: "12px",
    height: "12px",
    background: "white",
    borderRadius: "50%",
    border: "2px solid #d4a017",
    zIndex: 20,
  },
  bubbleDot2: {
    position: "absolute",
    top: "165px",
    left: "430px",
    width: "22px",
    height: "22px",
    background: "white",
    borderRadius: "50%",
    border: "2px solid #d4a017",
    zIndex: 20,
  },
  bubbleDot3: {
    position: "absolute",
    top: "160px",
    left: "510px",
    width: "35px",
    height: "35px",
    background: "white",
    borderRadius: "50%",
    border: "2px solid #d4a017",
    zIndex: 20,
  },
  bubbleDot4: {
    position: "absolute",
    top: "155px",
    left: "600px",
    width: "50px",
    height: "50px",
    background: "white",
    borderRadius: "50%",
    border: "2px solid #d4a017",
    zIndex: 20,
  }
};