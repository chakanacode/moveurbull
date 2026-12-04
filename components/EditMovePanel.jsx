"use client";
// components/EditMovePanel.jsx
//
// The actual email -> OTP -> edit flow for /edit-move, pulled out of that
// page so it can also be rendered inline (Homepage.jsx's "Edit Move" tab
// under the bull) without dragging along the standalone page's own full-
// viewport background/back-button chrome. `embedded` toggles between the
// two: false (default, used by app/edit-move/page.js) keeps the original
// full-page look; true drops the outer background/min-height/back button
// and just renders the card, sized to whatever container it's placed in.

import { supabase } from '@/lib/supabase';
import { useState } from "react";
import { useRouter } from "next/navigation";

// `initialEmail` (optional) pre-fills the email step — the post-booking
// "View my booking" button passes the address the customer just booked with.
export default function EditMovePanel({ embedded = false, initialEmail = "" }) {
  const router = useRouter();

  // UI Steps: 'email' -> 'otp' -> 'edit'
  const [step, setStep] = useState('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Auth & Job data
  const [email, setEmail] = useState(initialEmail);
  const [otpCode, setOtpCode] = useState("");
  const [job, setJob] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  // Edit form state
  const [editForm, setEditForm] = useState({
    date: "",
    time: "",
    notes: ""
  });

  const times = [
    { label: "8:00 AM", value: "08:00:00" }, { label: "9:00 AM", value: "09:00:00" },
    { label: "10:00 AM", value: "10:00:00" }, { label: "11:00 AM", value: "11:00:00" },
    { label: "12:00 PM", value: "12:00:00" }, { label: "1:00 PM", value: "13:00:00" },
    { label: "2:00 PM", value: "14:00:00" }, { label: "3:00 PM", value: "15:00:00" },
    { label: "4:00 PM", value: "16:00:00" }
  ];

  // Step 1: Send the 6-digit code to their email
  const sendCode = async () => {
    if (!email) {
      setError("Please enter your email address.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const { error } = await supabase.auth.signInWithOtp({
        email: email,
        options: {
          shouldCreateUser: true, // Creates a dummy auth user if they don't have one
        }
      });

      if (error) throw error;

      setStep('otp'); // Move to the OTP entry step
    } catch (err) {
      setError("Trouble sending code. Please check your email and try again.");
    } finally {
      setLoading(false);
    }
  };

  // Step 2: Verify the code and find their move
  const verifyCodeAndFindMove = async () => {
    if (!otpCode) {
      setError("Please enter the 6-digit code.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      // 1. Verify the code
      const { data: authData, error: authError } = await supabase.auth.verifyOtp({
        email: email,
        token: otpCode,
        type: 'email'
      });

      if (authError) throw new Error("Invalid code. Please try again.");

      // 2. Code is good! Now find their job in the database
      const { data: jobData, error: jobError } = await supabase
        .from('jobs')
        .select('*')
        .eq('email', email)
        .eq('status', 'pending')
        .single();

      if (jobError || !jobData) {
        throw new Error("Code verified, but we couldn't find a pending move for this email.");
      }

      // 3. Setup the edit form
      setJob(jobData);
      setEditForm({
        date: jobData.date,
        time: jobData.time,
        notes: jobData.notes || ""
      });
      setStep('edit');

    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  // Step 3: Save changes to the database
  const saveChanges = async () => {
    setLoading(true);
    try {
      const { error } = await supabase
        .from('jobs')
        .update({
          date: editForm.date,
          time: editForm.time,
          notes: editForm.notes
        })
        .eq('id', job.id);

      if (error) throw error;

      setJob({ ...job, ...editForm });
      setIsEditing(false);
      alert("Your move details have been updated successfully!");

    } catch (err) {
      alert("Error updating move. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  // Safety function to log them out when they hit back/cancel
  const resetAndLogout = async () => {
    await supabase.auth.signOut();
    setStep('email');
    setJob(null);
    setEmail("");
    setOtpCode("");
    setError("");
  };

  const card = (
    <div style={styles.contentBox}>
      <div style={{ textAlign: "center", marginBottom: "30px" }}>
        <h1 style={styles.title}>Edit Scheduled Move</h1>
        <p style={styles.subtitle}>Securely manage your booking details.</p>
      </div>

      {error && <p style={styles.errorText}>{error}</p>}

      {/* STEP 1: ENTER EMAIL */}
      {step === 'email' && (
        <div style={styles.formContainer}>
          <p style={{ color: "#0B3D2E", fontWeight: "600" }}>Enter the email address you used to book your move:</p>
          <input
            type="email"
            placeholder="name@example.com"
            style={styles.input}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />
          <button onClick={sendCode} style={styles.button} disabled={loading}>
            {loading ? "Sending..." : "Send Verification Code"}
          </button>
        </div>
      )}

      {/* STEP 2: ENTER OTP CODE */}
      {step === 'otp' && (
        <div style={styles.formContainer}>
          <p style={{ color: "#0B3D2E", fontWeight: "600" }}>
            We sent a 6-digit code to <strong>{email}</strong>. Enter it below:
          </p>
          <input
            type="text"
            placeholder="123456"
            style={{ ...styles.input, letterSpacing: "5px", textAlign: "center", fontSize: "24px" }}
            value={otpCode}
            onChange={(e) => setOtpCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
          />
          <button onClick={verifyCodeAndFindMove} style={styles.button} disabled={loading}>
            {loading ? "Verifying..." : "Verify Code"}
          </button>
          <button onClick={() => setStep('email')} style={styles.cancelLink}>
            Wrong email? Go back
          </button>
        </div>
      )}

      {/* STEP 3: VIEW / EDIT MOVE */}
      {step === 'edit' && job && (
        <div style={styles.detailsBox}>
          <h3 style={styles.sectionTitle}>Booking for {job.first_name} {job.last_name}</h3>
          <hr style={styles.divider} />

          {!isEditing ? (
            <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              <div style={styles.detailRow}>
                <span style={styles.detailLabel}>Date:</span>
                <span style={styles.detailValue}>{job.date}</span>
              </div>
              <div style={styles.detailRow}>
                <span style={styles.detailLabel}>Time:</span>
                <span style={styles.detailValue}>
                  {times.find(t => t.value === job.time)?.label || job.time}
                </span>
              </div>
              <div style={styles.detailRow}>
                <span style={styles.detailLabel}>Address:</span>
                <span style={styles.detailValue}>{job.address}</span>
              </div>
              {job.notes && (
                <div style={styles.detailRow}>
                  <span style={styles.detailLabel}>Notes:</span>
                  <span style={styles.detailValue}>{job.notes}</span>
                </div>
              )}

              <button onClick={() => setIsEditing(true)} style={styles.button}>
                Edit Date, Time, or Notes
              </button>
              <button onClick={resetAndLogout} style={styles.cancelLink}>
                Log Out
              </button>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: "15px" }}>
              <label style={styles.detailLabel}>New Date:</label>
              <input
                type="date"
                style={styles.input}
                value={editForm.date}
                onChange={(e) => setEditForm({ ...editForm, date: e.target.value })}
              />

              <label style={styles.detailLabel}>New Time:</label>
              <select
                style={styles.input}
                value={editForm.time}
                onChange={(e) => setEditForm({ ...editForm, time: e.target.value })}
              >
                {times.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
              </select>

              <label style={styles.detailLabel}>Update Notes:</label>
              <textarea
                placeholder="Update your notes here..."
                style={{ ...styles.input, height: "100px", resize: "none" }}
                value={editForm.notes}
                onChange={(e) => setEditForm({ ...editForm, notes: e.target.value })}
              />

              <div style={{ display: "flex", gap: "10px" }}>
                <button onClick={() => setIsEditing(false)} style={styles.secondaryButton}>
                  Cancel
                </button>
                <button onClick={saveChanges} style={styles.button} disabled={loading}>
                  {loading ? "Saving..." : "Save Changes"}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );

  if (embedded) {
    return <div style={styles.embeddedWrapper}>{card}</div>;
  }

  return (
    <div style={styles.page}>
      <div style={styles.backgroundLayer}>

        <div style={{ position: "absolute", top: "25px", left: "25px", zIndex: 30 }}>
          <button style={styles.backButton} onClick={() => router.push("/")}>
            ← Back to Home
          </button>
        </div>

        <div style={styles.wrapper}>
          {card}
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: { background: "#0f3d2e", minHeight: "100vh", position: "relative" },
  backgroundLayer: { background: "linear-gradient(to bottom, #0f3d2e, #1f5f46)", minHeight: "100vh", display: "flex", alignItems: "center", justifyContent: "center" },
  wrapper: { maxWidth: "600px", width: "100%", padding: "20px", position: "relative", zIndex: 2 },
  embeddedWrapper: { maxWidth: "600px", width: "100%", margin: "0 auto" },
  contentBox: { background: "linear-gradient(to bottom, #e8e0d0, #d6cbb7)", padding: "50px 40px", borderRadius: "30px", boxShadow: "0 20px 50px rgba(0,0,0,0.3)", border: "4px solid #d4a017" },
  title: { color: "#0B3D2E", fontSize: "32px", margin: "0 0 10px 0", fontWeight: "900", textAlign: "center" },
  subtitle: { color: "#1f5f46", fontSize: "16px", margin: 0, fontWeight: "600", textAlign: "center" },
  sectionTitle: { textAlign: "center", fontSize: 20, fontWeight: 900, color: "#0B3D2E", marginBottom: 15 },
  formContainer: { display: "flex", flexDirection: "column", gap: "15px" },
  input: { width: "100%", boxSizing: "border-box", padding: "16px", borderRadius: "10px", border: "2px solid #d4a017", background: "#ffffff", color: "#0B3D2E", fontWeight: 600, fontSize: "15px" },
  button: { width: "100%", padding: "18px", borderRadius: "10px", background: "#d4a017", color: "#0f3d2e", border: "2px solid #fff", fontWeight: "900", cursor: "pointer", fontSize: "18px", transition: "0.2s" },
  secondaryButton: { width: "100%", padding: "18px", borderRadius: "10px", background: "#f3eadb", color: "#0B3D2E", border: "2px solid #d4a017", fontWeight: "800", cursor: "pointer", fontSize: "18px" },
  errorText: { color: "#b91c1c", background: "#fee2e2", padding: "12px", borderRadius: "8px", border: "1px solid #ef4444", fontSize: "14px", fontWeight: "600", textAlign: "center", marginBottom: "15px" },
  detailsBox: { background: "#f3eadb", padding: "25px", borderRadius: "16px", border: "2px solid #d4a017", boxShadow: "inset 0 2px 10px rgba(0,0,0,0.05)" },
  detailRow: { display: "flex", justifyContent: "space-between", alignItems: "flex-start", padding: "10px 0", borderBottom: "1px solid rgba(11, 61, 46, 0.15)" },
  detailLabel: { color: "#0B3D2E", fontWeight: "800", fontSize: "16px", flexShrink: 0, marginTop: "5px" },
  detailValue: { color: "#1f5f46", fontWeight: "600", fontSize: "16px", textAlign: "right", wordBreak: "break-word", marginTop: "5px" },
  divider: { borderTop: "2px dashed rgba(212, 160, 23, 0.5)", borderBottom: "none", margin: "15px 0" },
  cancelLink: { background: "none", border: "none", color: "#0B3D2E", textDecoration: "underline", fontWeight: "600", cursor: "pointer", marginTop: "10px", fontSize: "14px", textAlign: "center", width: "100%" },
  backButton: { background: "rgba(255, 255, 255, 0.1)", color: "#d4a017", border: "2px solid #d4a017", padding: "10px 18px", borderRadius: "20px", fontWeight: "800", cursor: "pointer", fontSize: "14px", backdropFilter: "blur(4px)" },
};
