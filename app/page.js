"use client";
import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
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
  const [movers, setMovers] = useState(2);
  const [hours, setHours] = useState(2);
   const [booked, setBooked] = useState(false);

  const [form, setForm] = useState({
    firstName: "",
    lastName: "",
    phone: "",
    email: "",
    address: "",
    address2: "",
    date: "",
    time: "",
    notes: ""
  });

  const pricePerHour = 55;
  const total = movers * hours * pricePerHour;
  const animatedTotal = useCountUp(total);

  const formatPhone = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 10);

    if (digits.length < 4) return digits;
    if (digits.length < 7) {
      return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    }
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  const times = [
    { label: "8:00 AM", value: "08:00:00" },
    { label: "9:00 AM", value: "09:00:00" },
    { label: "10:00 AM", value: "10:00:00" },
    { label: "11:00 AM", value: "11:00:00" },
    { label: "12:00 PM", value: "12:00:00" },
    { label: "1:00 PM", value: "13:00:00" },
    { label: "2:00 PM", value: "14:00:00" },
    { label: "3:00 PM", value: "15:00:00" },
    { label: "4:00 PM", value: "16:00:00" },
    { label: "5:00 PM", value: "17:00:00" },
    { label: "6:00 PM", value: "18:00:00" },
  ];

 

  // ✅ CLEAN BOOKING FUNCTION (API ONLY)
  const bookMove = async () => {
    const missingFields = [];

    if (!form.firstName) missingFields.push("First Name");
    if (!form.lastName) missingFields.push("Last Name");
    if (!form.phone || form.phone.replace(/\D/g, "").length !== 10)
      missingFields.push("Valid Phone");
    if (!form.email) missingFields.push("Email");
    if (!form.address) missingFields.push("Address");
    if (!form.date) missingFields.push("Date");
    if (!form.time) missingFields.push("Time");

    if (missingFields.length > 0) {
      alert(`Please complete:\n\n• ${missingFields.join("\n• ")}`);
      return;
    }

    try {
      const res = await fetch("/api/book", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          first_name: form.firstName,
          last_name: form.lastName,
          phone: form.phone.replace(/\D/g, ""),
          email: form.email,
          address: form.address,
          second_address: form.address2,
          date: form.date,
          time: form.time,
          movers_needed: movers,
          hours: hours,
          description: form.notes
        }),
      });

      const data = await res.json();

      if (!data.success) {
        alert("Booking failed");
        return;
      }

      setBooked(true);

    } catch (err) {
      console.error("BOOK ERROR:", err);
      alert("Something went wrong");
    }
  };

  if (booked) {
    return (
      <div style={styles.page}>
        <div style={styles.confirmContainer}>
          <h1 style={styles.confirmTitle}>🎉 Move Booked!</h1>
          <p style={styles.confirmText}>
            Your move has been successfully scheduled.
          </p>

          <div style={styles.confirmCard}>
        
            <p><strong>Name:</strong> {form.firstName} {form.lastName}</p>
            <p><strong>Date:</strong> {form.date}</p>
            <p><strong>Time:</strong> {form.time}</p>
            <p><strong>Address:</strong> {form.address}</p>
            <p><strong>Movers:</strong> {movers}</p>
            <p><strong>Hours:</strong> {hours}</p>
            <p><strong>Total:</strong> ${total}</p>
          </div>               
          </div>
      </div>
    );
    
  }

 return (
  <div style={styles.page}>
    <div style={styles.backgroundLayer}>

      {/* 🔥 NEW HERO SECTION */}
      <div style={styles.hero}>
        <img src="/bull.png" style={styles.heroBull} />

        <motion.div
          style={styles.reviewLeft}
          animate={{ y: [0, -10, 0] }}
          transition={{ repeat: Infinity, duration: 3 }}
        >
          ⭐ “Fast & professional”
        </motion.div>

        <motion.div
          style={styles.reviewRight}
          animate={{ y: [0, -12, 0] }}
          transition={{ repeat: Infinity, duration: 3 }}
        >
          ⭐ “Super easy move”
        </motion.div>
      </div>

      {/* 👇 YOUR EXISTING WRAPPER STAYS */}
      <div style={styles.wrapper}>
  <div style={styles.right}>

    <div style={styles.section}>
      <h3 style={styles.sectionTitle}>Number of Movers</h3>

      <div style={styles.selectorWrap}>
        <motion.div
          layoutId="selectorMover"
          style={{
            ...styles.slider,
            left: `calc(${(movers - 1) * 20}% + 6px)`,
            right: "auto",
          }}
          transition={{ type: "spring", stiffness: 400, damping: 30 }}
        />

        {[1, 2, 3, 4, 5].map((num) => (
          <div
            key={num}
            onClick={() => setMovers(num)}
            onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
            onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
            style={{
              ...styles.selectorItem,
              color: movers === num ? "#fff" : "#0B3D2E",
            }}
          >
            {num}
          </div>
        ))}
      </div>
    </div>
<div style={styles.section}>
            <h3 style={styles.sectionTitle}>Hours Needed</h3>
            <div style={styles.selectorWrap}>
  <motion.div
  layoutId="selectorHours"
  style={{
    ...styles.slider,
    left: `calc(${(hours - 2) * 20}% + 6px)`,
right: "auto",
  }}
  transition={{ type: "spring", stiffness: 400, damping: 30 }}
/>

  {[2, 3, 4, 5, 6].map((num) => (
  <div
    key={num}
    onClick={() => setHours(num)}
    onMouseDown={(e) => (e.currentTarget.style.transform = "scale(0.95)")}
    onMouseUp={(e) => (e.currentTarget.style.transform = "scale(1)")}
    style={{
      ...styles.selectorItem,
      color: hours === num ? "#fff" : "#0B3D2E",
    }}
  >
    {num}
  </div>
))}
</div> {/* selectorWrap */}
</div> {/* section */}
     <div
  style={{
    margin: "10px 0 20px",
    padding: "14px 18px",
    background: "#f3eadb",
    borderRadius: 12,
    border: "1px solid rgba(0,0,0,0.05)",
  }}
>
  {/* formula */}
  <div
    style={{
      fontSize: 15,
      color: "#0f3d2e",
      opacity: 0.8,
    }}
  >
    <strong>{movers}</strong> Movers × <strong>{hours}</strong> Hrs × ${pricePerHour}
  </div>

  {/* animated total */}
  <div
    style={{
      fontSize: 34,
      fontWeight: 800,
      color: "#0f3d2e",
      marginTop: 4,
    }}
  >
    ${animatedTotal}
    <span style={{ fontSize: 16, marginLeft: 8, opacity: 0.7 }}>
      Total
    </span>
  </div>
</div>




          <div style={styles.formGrid}>
            <input placeholder="First Name" style={styles.input} onChange={(e)=>setForm({...form, firstName:e.target.value})} />
            <input placeholder="Last Name" style={styles.input} onChange={(e)=>setForm({...form, lastName:e.target.value})} />

            <input
              placeholder="Phone"
              style={styles.input}
              value={form.phone}
              onChange={(e) => {
                const formatted = formatPhone(e.target.value);
                setForm({ ...form, phone: formatted });
              }}
            />

            <input placeholder="Email" style={styles.input} onChange={(e)=>setForm({...form, email:e.target.value})} />

            <input placeholder="Address" style={styles.inputFull} onChange={(e)=>setForm({...form, address:e.target.value})} />
            <input placeholder="Second Location (optional)" style={styles.inputFull} onChange={(e)=>setForm({...form, address2:e.target.value})} />

            <input type="date" style={styles.input} onChange={(e)=>setForm({...form, date:e.target.value})} />

            <select style={styles.input} onChange={(e)=>setForm({...form, time:e.target.value})}>
  <option value="">Select Time</option>
  {times.map((t) => (
    <option key={t.value} value={t.value}>
      {t.label}
    </option>
  ))}
</select>
            <textarea placeholder="More info (optional)" style={styles.textarea} onChange={(e)=>setForm({...form, notes:e.target.value})} />
                  
        </div>
        </div>
      </div>
    </div>
    </div>
  );
}

const styles = {

  selectorWrap: {
  position: "relative",
  display: "grid",
  gridTemplateColumns: "repeat(5, 1fr)",
  background: "#f3eadb",
  borderRadius: 16,
  padding: 6,
  marginTop: 10,
  border: "2px solid #0B3D2E",
},

selectorItem: {
  height: 65,
  display: "flex",
  alignItems: "center",
  justifyContent: "center",
  fontWeight: 800,
  fontSize: 18,
  cursor: "pointer",
  zIndex: 2,
  transition: "all 0.2s ease"
},

slider: {
  position: "absolute",
  top: 6,
  height: "calc(100% - 12px)",
  width: "calc(20% - 6px)",
  background: "linear-gradient(135deg, #0B3D2E, #145A43)",
  borderRadius: 12,
  zIndex: 1,
  boxShadow: "0 6px 14px rgba(0,0,0,0.25)",
},
 page: {
  background: "transparent", // ✅ remove beige behind header
  minHeight: "100vh",
  padding: "0px", // ✅ removes gap under header
},
  backgroundLayer: {
    background: "linear-gradient(to bottom, #0f3d2e, #1f5f46)",
    minHeight: "100vh",
    paddingTop: 0,
  },
  confirmContainer: {
    maxWidth: "600px",
    margin: "100px auto",
    background: "#d0dee8",
    padding: "40px",
    borderRadius: "20px",
    textAlign: "center",
  },
  confirmTitle: {
    color: "#0f3d2e",
    fontSize: "32px",
    marginBottom: "10px",
  },
  confirmText: { marginBottom: "20px" },
  confirmCard: {
    background: "#fff",
    padding: "20px",
    borderRadius: "12px",
    marginBottom: "20px",
    textAlign: "left",
  },
    wrapper: {
  maxWidth: "900px",
  margin: "0 auto",
  padding: "0 20px",
  marginTop: "-90px", // 🔥 pulls card up under bull
  position: "relative",
  zIndex: 2,
},
  right: {
  background: "linear-gradient(to bottom, #e8e0d0, #d6cbb7)",
  padding: "70px 30px 30px", // 👈 space for bull
  borderRadius: "30px",
  position: "relative",
  boxShadow: "0 20px 50px rgba(0,0,0,0.3)",
},
  sectionTitle: {
  textAlign: "center",
  fontSize: 18,
  fontWeight: 900,
  color: "#0B3D2E",
  letterSpacing: "1px",
  textTransform: "uppercase",
  marginBottom: 6,
},

section: { marginBottom: "0px" },
row: {
  display: "grid",
  gridTemplateColumns: "repeat(5, 1fr)",
  gap: "10px",
  marginTop: 12,
},
option: {
  height: 70,
  borderRadius: 14, // 👈 no more pill
  border: "2px solid #0B3D2E",
  background: "#f8f8f8",
  cursor: "pointer",

  fontWeight: 800,
  fontSize: 20,

  display: "flex",
  alignItems: "center",
  justifyContent: "center",

  transition: "all 0.2s ease",
},
 activeOption: {
  background: "#0B3D2E",
  color: "#fff",
  boxShadow: "0 8px 20px rgba(0,0,0,0.25)",
  transform: "scale(1.05)",
},
  price: {
    color: "#0f3d2e",
    fontSize: "32px",
    fontWeight: "bold"
  },
  formGrid: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr",
    gap: "14px"
  },
  input: {
    padding: "14px",
    borderRadius: "10px",
    border: "1px solid #ccc"
  },
  inputFull: {
    gridColumn: "span 2",
    padding: "14px",
    borderRadius: "10px",
    border: "1px solid #ccc"
  },
  textarea: {
    gridColumn: "span 2",
    padding: "14px",
    borderRadius: "10px",
    border: "1px solid #ccc"
  },
  button: {
    width: "100%",
    marginTop: "4px",
    padding: "14px",
    borderRadius: "10px",
    background: "#d4a017",
    color: "#0f3d2e",
    border: "none",
    fontWeight: "bold",
  },

 hero: {
  height: "260px", // 🔥 more vertical space
  position: "relative",
  display: "flex",
  justifyContent: "center",
  alignItems: "flex-end",
},
heroBull: {
  width: "420px", // 🔥 bigger
  zIndex: 3,
  position: "absolute", // 🔥 important change
  bottom: "-10px",
  left: "50%",
  transform: "translateX(-50%)",
  filter: "drop-shadow(0 25px 40px rgba(0,0,0,0.6))",
},
reviewLeft: {
  position: "absolute",
  left: "8%",
  top: "60px",
  background: "#fff",
  padding: "8px 14px",
  borderRadius: "20px",
  fontSize: "14px",
  boxShadow: "0 8px 20px rgba(0,0,0,0.2)",
},

reviewRight: {
  position: "absolute",
  right: "8%",
  top: "80px",
  background: "#fff",
  padding: "8px 14px",
  borderRadius: "20px",
  fontSize: "14px",
  boxShadow: "0 8px 20px rgba(0,0,0,0.2)",
},
};