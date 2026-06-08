"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function MoverPage() {
  const formatDateTime = (date, time) => {
    const dt = new Date(`${date}T${time}`);
    return {
      date: dt.toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
        year: "numeric",
      }),
      time: dt.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
      }),
    };
  };

  const openMaps = (address) => {
    if (!address) return;
    const encodedAddress = encodeURIComponent(address);
    
    // Detect if the user is on an iOS device
    const isIOS = typeof window !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent || "");

    if (isIOS) {
      // Deep link to Apple Maps
      window.open(`maps://?q=${encodedAddress}`, "_blank");
    } else {
      // Deep link to Google Maps (works on Android and Desktop browsers seamlessly)
      window.open(`https://www.google.com/maps/search/?api=1&query=${encodedAddress}`, "_blank");
    }
  };

  const [user, setUser] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [myJobs, setMyJobs] = useState([]);
  const [stripeReady, setStripeReady] = useState(false);
  const [pendingJobs, setPendingJobs] = useState([]);
  const [tab, setTab] = useState("dashboard");
  const [authTab, setAuthTab] = useState("login");
  const [moveTab, setMoveTab] = useState("scheduled"); // <-- Add this new state
  const [contractAccepted, setContractAccepted] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [availableToday, setAvailableToday] = useState(false);
  const [scrolledToBottom, setScrolledToBottom] = useState(false);
  const [loading, setLoading] = useState(true);

  // Live global ticker for active job timers
  const [secondsTicker, setSecondsTicker] = useState(Date.now());

  useEffect(() => {
    init();
    // Ticker updates every second to force re-renders on active clocks
    const interval = setInterval(() => setSecondsTicker(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const init = async () => {
    setLoading(true);
    const { data } = await supabase.auth.getUser();
    setUser(data.user);

    if (data.user) {
      await fetchProfile(data.user.id);
      await fetchMyJobs(data.user.id);
      await fetchPendingJobs(data.user.id);
      await fetchJobs(data.user.id);
      await checkStripe(data.user.id);
    }
    setLoading(false);
  };

  // Phone Formatter
  const handlePhoneChange = (e) => {
    let input = e.target.value.replace(/\D/g, '');
    if (input.length > 10) input = input.slice(0, 10);
    
    let formatted = input;
    if (input.length > 6) {
      formatted = `(${input.slice(0, 3)}) ${input.slice(3, 6)}-${input.slice(6)}`;
    } else if (input.length > 3) {
      formatted = `(${input.slice(0, 3)}) ${input.slice(3)}`;
    } else if (input.length > 0) {
      formatted = `(${input}`;
    }
    setPhone(formatted);
  };

  // Helper to calculate live elapsed time string
  const getElapsedTime = (startedAtString) => {
    if (!startedAtString) return "00:00:00";
    const start = new Date(startedAtString).getTime();
    const elapsedMs = Math.max(0, Date.now() - start);
    
    const secs = Math.floor((elapsedMs / 1000) % 60);
    const mins = Math.floor((elapsedMs / (1000 * 60)) % 60);
    const hrs = Math.floor(elapsedMs / (1000 * 60 * 60));

    return [
      hrs.toString().padStart(2, "0"),
      mins.toString().padStart(2, "0"),
      secs.toString().padStart(2, "0")
    ].join(":");
  };
// Helper to calculate the final logged time for completed moves
  const getCompletedDuration = (startedAtString, completedAtString) => {
    if (!startedAtString || !completedAtString) return "N/A";
    const start = new Date(startedAtString).getTime();
    const end = new Date(completedAtString).getTime();
    const elapsedMs = Math.max(0, end - start);
    
    const secs = Math.floor((elapsedMs / 1000) % 60);
    const mins = Math.floor((elapsedMs / (1000 * 60)) % 60);
    const hrs = Math.floor(elapsedMs / (1000 * 60 * 60));

    return [
      hrs.toString().padStart(2, "0"),
      mins.toString().padStart(2, "0"),
      secs.toString().padStart(2, "0")
    ].join(":");
  };
  // Lifecycle Status Updater
  const updateJobLifecycle = async (assignmentId, nextStatus) => {
    const updateData = { tracking_status: nextStatus };
    
    if (nextStatus === "in_progress") {
      updateData.started_at = new Date().toISOString();
    } else if (nextStatus === "completed") {
      updateData.completed_at = new Date().toISOString();
    }

    const { error } = await supabase
      .from("job_assignments")
      .update(updateData)
      .eq("id", assignmentId);

    if (error) {
      alert("Status update failed: " + error.message);
    } else {
      if (user) await fetchMyJobs(user.id);
    }
  };

  const checkStripe = async (userId) => {
    const res = await fetch("/api/stripe/status", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId }),
    });
    const data = await res.json();
    setStripeReady(data.onboarded);
  };

  const startStripe = async () => {
    const { data: userData } = await supabase.auth.getUser();
    const res = await fetch("/api/stripe/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ userId: userData.user.id }),
    });
    const data = await res.json();
    if (data.url) {
      window.location.href = data.url;
    } else {
      alert("Stripe onboarding failed");
    }
  };

  const fetchProfile = async (userId) => {
    const { data } = await supabase
      .from("movers")
      .select("*")
      .eq("user_id", userId)
      .single();

    if (data) {
      setFirstName(data.first_name || "");
      setLastName(data.last_name || "");
      setPhone(data.phone || "");
      setZipCode(data.zip_code || "");
      setAvailableToday(data.available_today || false);
      setContractAccepted(data.contract_accepted || false);
    }
  };

  const fetchJobs = async (userId) => {
    const { data: jobsData } = await supabase.from("jobs").select("*");
    const { data: myRequests } = await supabase
      .from("job_requests")
      .select("job_id")
      .eq("mover_id", userId);

    const requestedIds = (myRequests || []).map(r => r.job_id);
    const now = new Date();

    let filtered = (jobsData || []).filter((job) => {
      if (requestedIds.includes(job.id)) return false;
      if (job.movers_assigned >= job.movers_needed) return false;
      const jobTime = new Date(`${job.date}T${job.time}`);
      if (jobTime < now) return false;
      return true;
    });

    filtered.sort((a, b) => {
      const dateA = new Date(`${a.date}T${a.time}`);
      const dateB = new Date(`${b.date}T${b.time}`);
      if (a.zip_code === zipCode && b.zip_code !== zipCode) return -1;
      if (b.zip_code === zipCode && a.zip_code !== zipCode) return 1;
      return dateA - dateB;
    });

    setJobs(filtered);
  };

  const fetchMyJobs = async (userId) => {
    const { data } = await supabase
      .from("job_assignments")
      .select("*, jobs(*)")
      .eq("mover_id", userId);

    const unique = [];
    const seen = new Set();

    (data || []).forEach((j) => {
      if (!seen.has(j.job_id)) {
        seen.add(j.job_id);
        unique.push(j);
      }
    });
    setMyJobs(unique);
  };

  const fetchPendingJobs = async (userId) => {
    const { data } = await supabase
      .from("job_requests")
      .select("*, jobs(*)")
      .eq("mover_id", userId)
      .eq("status", "pending");

    setPendingJobs(data || []);
  };

  const signUp = async () => {
    const { data, error } = await supabase.auth.signUp({ email, password });
    if (error) return alert(error.message);

    await supabase.from("movers").insert([
      {
        user_id: data.user.id,
        first_name: firstName,
        last_name: lastName,
        phone,
        zip_code: zipCode,
      },
    ]);
    alert("Account created!");
    setAuthTab("login");
  };

  const login = async () => {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) alert(error.message);
    else init();
  };

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
  };

  const requestJob = async (jobId) => {
    const { data: userData } = await supabase.auth.getUser();
    await supabase.from("job_requests").insert([
      {
        job_id: jobId,
        mover_id: userData.user.id,
        status: "pending",
      },
    ]);
    fetchPendingJobs(userData.user.id);
    fetchJobs(userData.user.id);
  };

  const passJob = async (jobId) => {
    const { data: userData } = await supabase.auth.getUser();
    await supabase.from("job_requests").insert([
      {
        job_id: jobId,
        mover_id: userData.user.id,
        status: "rejected",
      },
    ]);
    fetchJobs(userData.user.id);
  };

  const saveProfile = async () => {
    const { data: userData } = await supabase.auth.getUser();
    await supabase
      .from("movers")
      .update({
        first_name: firstName,
        last_name: lastName,
        phone,
        zip_code: zipCode,
        available_today: availableToday,
      })
      .eq("user_id", userData.user.id);

    alert("Profile updated!");
  };

  if (loading) {
    return (
      <div style={styles.page}>
        <div style={styles.container}>
          <div style={styles.card}>
            <h2 style={{ color: "#0f3d2e", textAlign: "center" }}>Loading your Moveboard...</h2>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div style={styles.page}>
        <style>{`
          input::placeholder {
            color: #666666 !important;
            opacity: 1 !important;
          }
        `}</style>
        <div style={{ ...styles.container, maxWidth: 500 }}>
          <div style={styles.card}>
            <h1 style={{ ...styles.sectionTitle, color: "#0f3d2e", textAlign: "center" }}>
              Mover Access
            </h1>
            <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
              <button style={authTab === "login" ? styles.activeAuthTab : styles.authTab} onClick={() => setAuthTab("login")}>Login</button>
              <button style={authTab === "signup" ? styles.activeAuthTab : styles.authTab} onClick={() => setAuthTab("signup")}>Sign Up</button>
            </div>
            {authTab === "login" && (
              <>
                <input placeholder="Email" value={email} style={styles.input} onChange={(e) => setEmail(e.target.value)} />
                <input type="password" placeholder="Password" value={password} style={styles.input} onChange={(e) => setPassword(e.target.value)} />
                <button style={styles.button} onClick={login}>Login</button>
              </>
            )}
            {authTab === "signup" && (
              <>
                <input placeholder="First Name" value={firstName} style={styles.input} onChange={(e) => setFirstName(e.target.value)} />
                <input placeholder="Last Name" value={lastName} style={styles.input} onChange={(e) => setLastName(e.target.value)} />
                <input placeholder="Phone" value={phone} style={styles.input} onChange={handlePhoneChange} maxLength={14} />
                <input placeholder="Zip Code" value={zipCode} style={styles.input} onChange={(e) => setZipCode(e.target.value)} />
                <input placeholder="Email" value={email} style={styles.input} onChange={(e) => setEmail(e.target.value)} />
                <input type="password" placeholder="Password" value={password} style={styles.input} onChange={(e) => setPassword(e.target.value)} />
                <button style={styles.button} onClick={signUp}>Create Account</button>
              </>
            )}
          </div>
        </div>
      </div>
    );
  }

  if (!firstName || !lastName || !phone || !zipCode) {
    return (
      <div style={styles.page}>
        <style>{`
          input::placeholder {
            color: #666666 !important;
            opacity: 1 !important;
          }
        `}</style>
        <div style={styles.container}>
          <div style={styles.card}>
            <h2 style={{ ...styles.sectionTitle, color: "#0f3d2e" }}>Complete Your Profile</h2>
            <input placeholder="First Name" value={firstName} style={styles.input} onChange={(e)=>setFirstName(e.target.value)} />
            <input placeholder="Last Name" value={lastName} style={styles.input} onChange={(e)=>setLastName(e.target.value)} />
            <input placeholder="Phone" value={phone} style={styles.input} onChange={handlePhoneChange} maxLength={14} />
            <input placeholder="Zip Code" value={zipCode} style={styles.input} onChange={(e)=>setZipCode(e.target.value)} />
            <button style={styles.button} onClick={saveProfile}>Save & Continue</button>
          </div>
        </div>
      </div>
    );
  }

  if (!contractAccepted) {
    return (
      <div style={styles.page}>
        <div style={styles.container}>
          <div style={styles.card}>
            <h2 style={{ color: "#0f3d2e", marginBottom: 10 }}>Independent Contractor Agreement</h2>
            <div
              onScroll={(e) => {
                const el = e.target;
                if (el.scrollTop + el.clientHeight >= el.scrollHeight - 10) {
                  setScrolledToBottom(true);
                }
              }}
              style={{
                maxHeight: 550,
                overflowY: "scroll",
                marginBottom: 20,
                fontSize: 15,
                lineHeight: 1.6,
                color: "#222",
                paddingRight: 10
              }}
            >
              <p style={{ fontWeight: "700", marginTop: 15 }}>MOVEURBULL INDEPENDENT CONTRACTOR AGREEMENT</p>
              <p><strong>Last Updated:</strong> April 2026</p>
              <p>This Independent Contractor Agreement (“Agreement”) is entered into between Moveurbull LLC (“Company”) and the individual accepting this agreement (“Contractor”).</p>
              <p><strong>1. Independent Contractor Relationship</strong><br/>Contractor agrees that they are an independent contractor and not an employee of Moveurbull LLC...</p>
              <p><strong>2. Services</strong><br/>Contractor may accept moving, labor, or related service jobs through the Moveurbull platform...</p>
              <p><strong>3. Payment</strong><br/>Contractor will be paid per job based on the agreed hourly rate displayed in the platform...</p>
              <p><strong>4. Taxes</strong><br/>Contractor acknowledges they are solely responsible for taxes...</p>
              <p><strong>5. Equipment & Expenses</strong><br/>Contractor is responsible for providing their own equipment...</p>
              <p><strong>6. Liability</strong><br/>Contractor is solely responsible for any damage or injury...</p>
              <p><strong>7. Conduct</strong><br/>Contractor agrees to act professionally...</p>
              <p><strong>8. No Guarantee of Work</strong><br/>Moveurbull LLC does not guarantee work...</p>
              <p><strong>9. Termination</strong><br/>This Agreement may be terminated at any time...</p>
              <p><strong>10. Agreement Acceptance</strong><br/>By accepting this Agreement, Contractor acknowledges understanding...</p>
              <p><strong>Contractor Name:</strong> {firstName} {lastName}</p>
              <p><strong>Date:</strong> {new Date().toLocaleDateString()}</p>
              <p><strong>By clicking “I Agree”, you accept this Agreement electronically.</strong></p>
            </div>
            <p style={{ fontSize: 12, opacity: 0.7, marginBottom: 10, color: "#333" }}>Please scroll to the bottom to enable acceptance.</p>
            <button
              style={{ ...styles.button, width: "100%", opacity: scrolledToBottom ? 1 : 0.5, cursor: scrolledToBottom ? "pointer" : "not-allowed" }}
              disabled={!scrolledToBottom}
              onClick={async () => {
                const { data: userData } = await supabase.auth.getUser();
                await supabase
                  .from("movers")
                  .update({ contract_accepted: true, contract_accepted_at: new Date() })
                  .eq("user_id", userData.user.id);
                setContractAccepted(true);
              }}
            >
              I Agree & Continue
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!stripeReady) {
    return (
      <div style={styles.page}>
        <div style={styles.container}>
          <div style={{ ...styles.card, textAlign: "center", padding: "40px 20px" }}>
            <h2 style={{ color: "#0f3d2e", marginBottom: 15 }}>Setup Payments</h2>
            <p style={{ color: "#333333", marginBottom: 25, fontSize: "16px" }}>
              You must connect your Stripe account to receive payouts.
            </p>
            <button style={{ ...styles.button, width: "100%", maxWidth: "300px", margin: "0 auto" }} onClick={startStripe}>
              Connect Stripe
            </button>
          </div>
        </div>
      </div>
    );
  }

 // --- Calculate Upcoming Move ---
  const now = new Date();
  
  // Sort all claimed jobs by closest date/time first
  const sortedMyJobs = [...myJobs].sort((a, b) => {
    if (!a.jobs || !b.jobs) return 0;
    const dateA = new Date(`${a.jobs.date}T${a.jobs.time}`);
    const dateB = new Date(`${b.jobs.date}T${b.jobs.time}`);
    return dateA - dateB;
  });

  // Find the first job that isn't completed yet
  const nextMove = sortedMyJobs.find(assignment => assignment.tracking_status !== "completed");
  
  // Scheduled jobs: exclude the featured next move AND exclude completed moves
  const scheduledMovesList = sortedMyJobs.filter(
    assignment => assignment.id !== (nextMove ? nextMove.id : null) && assignment.tracking_status !== "completed"
  );

  // Completed jobs: ONLY moves marked as completed
  const completedMovesList = sortedMyJobs.filter(
    assignment => assignment.tracking_status === "completed"
  );

  // Determine which list to show based on the active tab
  const activeMovesList = moveTab === "scheduled" ? scheduledMovesList : completedMovesList;

  return (
    <div style={styles.page}>
      <style>{`
        @keyframes pulse {
          0% { transform: scale(1); opacity: 1; }
          100% { transform: scale(1.2); opacity: 0.6; }
        }
        input::placeholder {
          color: #666666 !important;
          opacity: 1 !important;
        }
      `}</style>
      
      <div style={styles.container}>
        <div style={styles.topBar}>
          <button style={tab === "dashboard" ? styles.navActive : styles.buttonOutline} onClick={() => setTab("dashboard")}>Dashboard</button>
          <button style={tab === "profile" ? styles.navActive : styles.buttonOutline} onClick={() => setTab("profile")}>Profile</button>
          <button style={styles.buttonOutline} onClick={logout}>Logout</button>
        </div>

       {/* Updated Page Title */}
        <div style={{ textAlign: "center", marginBottom: "30px" }}>
          <h1 style={styles.pageTitleBadge}>
            {tab === "profile" ? "UR Profile" : "UR Moveboard"}
          </h1>
        </div>

        {tab === "dashboard" && (
          <div style={{ display: "flex", flexDirection: "column", gap: "30px", width: "100%" }}>
            
            {/* --- UR NEXT MOVE HERO BOX --- */}
            {nextMove && nextMove.jobs && (
              <div style={styles.nextMoveCard}>
                <h2 style={{ ...styles.dashboardSectionBadge, margin: "0 0 15px 0", background: "#0f3d2e", color: "#d4a017" }}>
                  🚨 UR Next Move
                </h2>
                
                <div style={styles.jobCardLayout}>
                  <div style={styles.infoColumn}>
                    <p 
                      style={{...styles.addressLink, fontSize: "22px"}} 
                      onClick={() => openMaps(nextMove.jobs.address)}
                      title="Open in Maps"
                    >
                      📍 {nextMove.jobs.address}
                    </p>
                    <div style={{ ...styles.detailsGrid, marginTop: "10px" }}>
                      <p style={{...styles.subtle, fontSize: "16px"}}>📅 <strong>Date:</strong> {formatDateTime(nextMove.jobs.date, nextMove.jobs.time).date}</p>
                      <p style={{...styles.subtle, fontSize: "16px"}}>⏰ <strong>Time:</strong> {formatDateTime(nextMove.jobs.date, nextMove.jobs.time).time}</p>
                      <p style={{...styles.subtle, fontSize: "16px"}}>⏱ <strong>Duration:</strong> {nextMove.jobs.hours} hrs</p>
                      <p style={{...styles.subtle, fontSize: "16px"}}>👥 <strong>Movers:</strong> {nextMove.jobs.movers_assigned}/{nextMove.jobs.movers_needed}</p>
                    </div>
                    {nextMove.jobs.notes && (
                      <div style={styles.notesContainer}>
                        <p style={styles.notesText}>📝 <strong>Notes:</strong> {nextMove.jobs.notes}</p>
                      </div>
                    )}
                  </div>

                  <div style={styles.actionColumn}>
                    <div style={styles.payBadge}>
                      <span style={{ fontSize: "14px", color: "#555" }}>Est. Pay Check</span>
                      <span style={{ fontSize: "28px", fontWeight: "900", color: "#1e7e34" }}>
                        ${(nextMove.jobs.mover_pay_per_hour || 20) * nextMove.jobs.hours}
                      </span>
                    </div>
                    
                    <div style={styles.trackingConsole}>
                      {(!nextMove.tracking_status || nextMove.tracking_status === "assigned") && (
                        <button style={{ ...styles.button, width: "100%" }} onClick={() => updateJobLifecycle(nextMove.id, "en_route")}>
                          🚗 Head to Location
                        </button>
                      )}
                      {nextMove.tracking_status === "en_route" && (
                        <button style={{ ...styles.button, background: "#0f3d2e", color: "#fff", width: "100%" }} onClick={() => updateJobLifecycle(nextMove.id, "in_progress")}>
                          ⏱ Arrived & Start
                        </button>
                      )}
                      {nextMove.tracking_status === "in_progress" && (
                        <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
                          <div style={styles.liveTimerBadge}>
                            <span style={styles.redDot} /> CLOCK: {getElapsedTime(nextMove.started_at)}
                          </div>
                          <button style={{ ...styles.button, background: "#b22222", color: "#fff", width: "100%" }} onClick={() => { if(window.confirm("Finish move?")) updateJobLifecycle(nextMove.id, "completed"); }}>
                            🛑 Finish Move
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div style={styles.dashboardGrid}>
              
              {/* Left Column: Scheduled & Completed Moves */}
              <div style={styles.column}>
                <div style={styles.tabGroup}>
                  <button 
                    style={moveTab === "scheduled" ? styles.tabActive : styles.tabInactive} 
                    onClick={() => setMoveTab("scheduled")}
                  >
                    Scheduled Moves
                  </button>
                  <button 
                    style={moveTab === "completed" ? styles.tabActive : styles.tabInactive} 
                    onClick={() => setMoveTab("completed")}
                  >
                    Completed Moves
                  </button>
                </div>

                {activeMovesList.length === 0 ? (
                  <p style={{ color: "#0f3d2e", opacity: 0.8 }}>
                    {moveTab === "scheduled" ? "No additional scheduled moves." : "No completed moves yet."}
                  </p>
                ) : (
                  activeMovesList.map((assignment) => {
                    const job = assignment.jobs;
                    if (!job) return null;
                    
                    const hourlyPay = job.mover_pay_per_hour || 20; 
                    const totalPay = hourlyPay * job.hours;
                    const { date: formattedDate, time: formattedTime } = formatDateTime(job.date, job.time);
                    const currentStatus = assignment.tracking_status || "assigned";

                    return (
                      <div key={assignment.id} style={styles.jobCard}>
                        <div style={styles.jobCardLayout}>
                          
                          <div style={styles.infoColumn}>
                            <p 
                              style={styles.addressLink} 
                              onClick={() => openMaps(job.address)}
                              title="Open in Maps"
                            >
                              📍 {job.address}
                            </p>
                            <div style={styles.detailsGrid}>
                              <p style={styles.subtle}>📅 <strong>Date:</strong> {formattedDate}</p>
                              <p style={styles.subtle}>⏰ <strong>Time:</strong> {formattedTime}</p>
                              <p style={styles.subtle}>⏱ <strong>Duration:</strong> {job.hours} hrs</p>
                              <p style={styles.subtle}>👥 <strong>Crew Size:</strong> {job.movers_assigned}/{job.movers_needed} Movers</p>
                            </div>
                            {job.notes && (
                              <div style={styles.notesContainer}>
                                <p style={styles.notesText}>📝 <strong>Notes:</strong> {job.notes}</p>
                              </div>
                            )}
                          </div>

                          <div style={styles.actionColumn}>
                            <div style={styles.payBadge}>
                              <span style={{ fontSize: "14px", color: "#555" }}>Est. Pay Check</span>
                              <span style={{ fontSize: "24px", fontWeight: "800", color: "#1e7e34" }}>${totalPay}</span>
                              <span style={{ fontSize: "11px", color: "#666" }}>(${hourlyPay}/hr)</span>
                            </div>

                            <div style={styles.trackingConsole}>
                              {currentStatus === "assigned" && (
                                <button 
                                  style={{ ...styles.button, background: "#d4a017", width: "100%" }}
                                  onClick={() => updateJobLifecycle(assignment.id, "en_route")}
                                >
                                  🚗 On The Way
                                </button>
                              )}

                              {currentStatus === "en_route" && (
                                <button 
                                  style={{ ...styles.button, background: "#0f3d2e", color: "#fff", width: "100%" }}
                                  onClick={() => updateJobLifecycle(assignment.id, "in_progress")}
                                >
                                  ⏱ Arrived & Start Move
                                </button>
                              )}

                              {currentStatus === "in_progress" && (
                                <div style={{ display: "flex", flexDirection: "column", gap: 10, width: "100%" }}>
                                  <div style={styles.liveTimerBadge}>
                                    <span style={styles.redDot} />
                                    CLOCK: {getElapsedTime(assignment.started_at)}
                                  </div>
                                  <button 
                                    style={{ ...styles.button, background: "#b22222", color: "#fff", width: "100%" }}
                                    onClick={() => {
                                      if(window.confirm("Are you sure you want to stop the timer and finalize this move?")) {
                                        updateJobLifecycle(assignment.id, "completed");
                                      }
                                    }}
                                  >
                                    🛑 Stop Timer & Finish
                                  </button>
                                </div>
                              )}

                             {currentStatus === "completed" && (
                                <div style={{ ...styles.completedBadge, display: "flex", flexDirection: "column", gap: "6px" }}>
                                  <span>✅ Move Done!</span>
                                  {assignment.started_at && assignment.completed_at && (
                                    <span style={{ 
                                      fontSize: "14px", 
                                      fontWeight: "600", 
                                      background: "rgba(0,0,0,0.15)", 
                                      padding: "4px 8px", 
                                      borderRadius: "6px" 
                                    }}>
                                      ⏱ Logged: {getCompletedDuration(assignment.started_at, assignment.completed_at)}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>
                          </div>

                        </div>
                      </div>
                    );
                  })
                )}
              </div>

              {/* Right Column: Available Moves */}
              <div style={styles.column}>
                <div style={styles.tabGroup}>
                  <div style={{ ...styles.tabActive, cursor: "default" }}>Available Moves</div>
                </div>
                
                {jobs.length === 0 ? (
                  <p style={{ color: "#0f3d2e", opacity: 0.8 }}>No open moves available right now.</p>
                ) : (
                  jobs.map((job) => {
                    const hourlyPay = job.mover_pay_per_hour || 20;
                    const totalPay = hourlyPay * job.hours;
                    const { date: formattedDate, time: formattedTime } = formatDateTime(job.date, job.time);

                    return (
                      <div key={job.id} style={styles.jobCard}>
                        <div style={styles.jobCardLayout}>
                          
                          <div style={styles.infoColumn}>
                            <p 
                              style={styles.addressLink} 
                              onClick={() => openMaps(job.address)}
                              title="Open in Maps"
                            >
                              📍 {job.address}
                            </p>
                            <div style={styles.detailsGrid}>
                              <p style={styles.subtle}>📅 <strong>Date:</strong> {formattedDate}</p>
                              <p style={styles.subtle}>⏰ <strong>Time:</strong> {formattedTime}</p>
                              <p style={styles.subtle}>⏱ <strong>Duration:</strong> {job.hours} hrs</p>
                              <p style={styles.subtle}>👥 <strong>Crew:</strong> {job.movers_assigned}/{job.movers_needed} assigned</p>
                            </div>
                            {job.notes && (
                              <div style={styles.notesContainer}>
                                <p style={styles.notesText}>📝 <strong>Notes:</strong> {job.notes}</p>
                              </div>
                            )}
                          </div>

                          <div style={styles.actionColumn}>
                            <div style={styles.payBadge}>
                              <span style={{ fontSize: "14px", color: "#555" }}>Payout offer</span>
                              <span style={{ fontSize: "24px", fontWeight: "800", color: "#1e7e34" }}>${totalPay}</span>
                              <span style={{ fontSize: "11px", color: "#666" }}>(${hourlyPay}/hr)</span>
                            </div>
                            <div style={{ display: "flex", gap: 10, width: "100%", marginTop: 5 }}>
                              <button style={{ ...styles.button, flex: 2 }} onClick={() => requestJob(job.id)}>Request</button>
                              <button style={{ ...styles.button, background: "#ccc", color: "#000", flex: 1 }} onClick={() => passJob(job.id)}>Pass</button>
                            </div>
                          </div>

                        </div>
                      </div>
                    );
                  })
                )}
              </div>

            </div>
          </div>
        )}

        {tab === "profile" && (
          <div style={styles.card}>
            <h2 style={{...styles.sectionTitle, color: "#0f3d2e", margin: "10px 0 20px"}}>Profile</h2>
            <input placeholder="First Name" value={firstName} style={styles.input} onChange={(e)=>setFirstName(e.target.value)} />
            <input placeholder="Last Name" value={lastName} style={styles.input} onChange={(e)=>setLastName(e.target.value)} />
            <input placeholder="Phone" value={phone} style={styles.input} onChange={handlePhoneChange} maxLength={14} />
            <input placeholder="Zip Code" value={zipCode} style={styles.input} onChange={(e)=>setZipCode(e.target.value)} />

            <h3 style={{ marginTop: 20, color: "#0f3d2e" }}>Availability</h3>
            <div style={{ display: "flex", gap: 10, marginBottom: 15, color: "#333" }}>
              <input type="checkbox" checked={availableToday} onChange={(e)=>setAvailableToday(e.target.checked)} />
              <span>Available Today</span>
            </div>

            <button style={styles.button} onClick={saveProfile}>Save Profile</button>
          </div>
        )}
      </div>
    </div>
  );
}

const styles = {
  page: { minHeight: "100vh", background: "#35a382", padding: "20px 0" },
  container: { maxWidth: "1600px", margin: "0 auto", padding: "0 20px" },
  
  topBar: { display: "flex", justifyContent: "flex-end", alignItems: "center", gap: 15, marginBottom: 10 },
  
  // Dashboard and Profile inactive states updated to match the Logout button outline style
  navActive: { padding: "8px 16px", borderRadius: 8, background: "#d4a017", border: "2px solid #d4a017", color: "#0f3d2e", cursor: "pointer", fontWeight: "700", fontSize: "16px" },
  buttonOutline: { padding: "8px 16px", borderRadius: 8, border: "2px solid #d4a017", background: "transparent", color: "#0f3d2e", cursor: "pointer", fontWeight: "600", fontSize: "16px" },
  
  dashboardGrid: { display: "flex", flexWrap: "wrap", gap: "30px", alignItems: "flex-start" },
  column: { flex: "1 1 45%", minWidth: "350px", display: "flex", flexDirection: "column" },

  authTab: { flex: 1, padding: 12, borderRadius: 10, background: "#f5e6b3", border: "2px solid #d4a017", color: "#0f3d2e", cursor: "pointer", fontWeight: "600" },
  activeAuthTab: { flex: 1, padding: 12, borderRadius: 10, background: "#d4a017", color: "#0f3d2e", fontWeight: "700", cursor: "pointer", border: "2px solid #d4a017" },
  
  sectionTitle: { textAlign: "left", color: "#0f3d2e", fontSize: "22px", fontWeight: "700", margin: "10px 0 15px", letterSpacing: 0.5 },
  
  dashboardSectionBadge: {
    display: "inline-block",
    background: "#d4a017",
    color: "#0f3d2e",
    padding: "8px 16px",
    borderRadius: "8px",
    fontSize: "22px",
    fontWeight: "700",
    margin: "10px 0 15px",
    letterSpacing: 0.5
  },

  tabGroup: { 
    display: "flex", 
    gap: "10px", 
    margin: "10px 0 15px",
    flexWrap: "wrap"
  },
  tabActive: {
    background: "#d4a017",
    color: "#0f3d2e",
    padding: "8px 16px",
    borderRadius: "8px",
    fontSize: "22px",
    fontWeight: "700",
    letterSpacing: 0.5,
    border: "2px solid #d4a017",
    cursor: "pointer",
    display: "inline-block"
  },
  tabInactive: {
    background: "transparent",
    color: "#0f3d2e",
    padding: "8px 16px",
    borderRadius: "8px",
    fontSize: "22px",
    fontWeight: "700",
    letterSpacing: 0.5,
    border: "2px solid #d4a017",
    cursor: "pointer",
    opacity: 0.6,
    transition: "opacity 0.2s"
  },

  card: { background: "#e8e0d0", padding: 30, borderRadius: 16, maxWidth: 900, margin: "0 auto" },
  
  nextMoveCard: {
    background: "#e8e0d0", 
    padding: "30px", 
    borderRadius: "16px", 
    border: "3px solid #d4a017",
    boxShadow: "0 8px 24px rgba(15, 61, 46, 0.2)",
    marginBottom: "10px"
  },
  
  jobCard: { background: "#e8e0d0", padding: "24px", borderRadius: 14, marginBottom: 20, boxShadow: "0 4px 12px rgba(0,0,0,0.15)" },
  jobCardLayout: { display: "flex", justifyContent: "space-between", gap: "24px", flexWrap: "wrap" },
  infoColumn: { flex: "2 1 300px", display: "flex", flexDirection: "column", gap: "10px" },
  actionColumn: { flex: "1 1 200px", display: "flex", flexDirection: "column", gap: "12px", justifyContent: "center", alignItems: "stretch", borderLeft: "1px solid rgba(15, 61, 46, 0.15)", paddingLeft: "20px" },
  
  addressLink: { fontWeight: "800", fontSize: "18px", cursor: "pointer", textDecoration: "underline", color: "#0f3d2e", margin: 0, lineHeight: "1.4" },
  detailsGrid: { display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(140px, 1fr))", gap: "8px", marginTop: "4px" },
  subtle: { color: "#2e4a3f", fontSize: "14px", margin: 0 },
  notesContainer: { background: "rgba(255,255,255,0.4)", padding: "10px 14px", borderRadius: "8px", marginTop: "6px" },
  notesText: { color: "#333", fontSize: "13.5px", margin: 0, lineHeight: "1.4" },
  
  payBadge: { display: "flex", flexDirection: "column", alignItems: "center", background: "rgba(255,255,255,0.6)", padding: "10px", borderRadius: "10px", border: "1px solid rgba(30, 126, 52, 0.2)" },
  trackingConsole: { width: "100%" },

  input: { 
    padding: "12px", 
    borderRadius: "8px", 
    border: "1px solid #0f3d2e", 
    width: "100%", 
    marginBottom: "12px",
    background: "#ffffff", 
    color: "#0f3d2e",
    fontSize: "16px",
    boxSizing: "border-box"
  },
  
  button: { display: "block", padding: "12px 24px", borderRadius: 10, background: "#d4a017", border: "none", color: "#0f3d2e", fontWeight: "700", cursor: "pointer", transition: "all 0.2s", textAlign: "center" },
  
  pageTitleBadge: { 
    display: "inline-block", 
    background: "#d4a017", 
    color: "#0f3d2e", 
    padding: "12px 32px", 
    borderRadius: "12px", 
    fontSize: "32px", 
    fontWeight: "900", 
    margin: "0", 
    letterSpacing: 1,
    boxShadow: "0 4px 6px rgba(0,0,0,0.1)" 
  },

  liveTimerBadge: { display: "flex", alignItems: "center", justifyContent: "center", gap: 8, background: "#fff", border: "2px solid #b22222", padding: "10px", borderRadius: 8, color: "#b22222", fontWeight: "700", fontFamily: "monospace", fontSize: "15px" },
  redDot: { width: 10, height: 10, borderRadius: "50%", background: "#b22222", animation: "pulse 1.5s infinite alternate" },
  completedBadge: { background: "#1e7e34", color: "#fff", padding: "12px", borderRadius: 8, fontWeight: "700", textAlign: "center" }
};