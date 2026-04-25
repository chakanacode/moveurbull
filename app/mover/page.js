"use client";
import Header from "@/components/Header";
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
  const [user, setUser] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [myJobs, setMyJobs] = useState([]);
  const [stripeReady, setStripeReady] = useState(false);
  const [pendingJobs, setPendingJobs] = useState([]);
  const [tab, setTab] = useState("dashboard");
  const [authTab, setAuthTab] = useState("login");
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
  useEffect(() => {
    init();
  }, []);

  const init = async () => {
  setLoading(true); // 👈 START LOADING
  const { data } = await supabase.auth.getUser();
  setUser(data.user);

  if (data.user) {
    await fetchProfile(data.user.id);
    await fetchMyJobs(data.user.id);
    await fetchPendingJobs(data.user.id);
    await fetchJobs(data.user.id);
    await checkStripe(data.user.id);
  }

  setLoading(false); // 👈 DONE LOADING
};
  const checkStripe = async (userId) => {
  const res = await fetch("/api/stripe/status", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ userId }), // ✅ FIXED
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
          <h2 style={{ color: "#0f3d2e" }}>
            Loading your dashboard...
          </h2>
        </div>
      </div>
    </div>
  );
}
  if (!user) {
    return (
      <div style={styles.page}>
        <div style={{ ...styles.container, maxWidth: 500 }}>
          <div style={styles.card}>
            <h1 style={{ ...styles.sectionTitle, color: "#0f3d2e", textAlign: "center" }}>
              Mover Access
            </h1>

            <div style={{ display: "flex", gap: 10, marginBottom: 20 }}>
              <button style={authTab === "login" ? styles.activeTab : styles.tab} onClick={() => setAuthTab("login")}>
                Login
              </button>
              <button style={authTab === "signup" ? styles.activeTab : styles.tab} onClick={() => setAuthTab("signup")}>
                Sign Up
              </button>
            </div>

            {authTab === "login" && (
              <>
                <input placeholder="Email" style={styles.input} onChange={(e) => setEmail(e.target.value)} />
                <input type="password" placeholder="Password" style={styles.input} onChange={(e) => setPassword(e.target.value)} />
                <button style={styles.button} onClick={login}>Login</button>
              </>
            )}

            {authTab === "signup" && (
              <>
                <input
  placeholder="First Name"
  style={styles.input}
  onChange={(e) => setFirstName(e.target.value)}
/>

<input
  placeholder="Last Name"
  style={styles.input}
  onChange={(e) => setLastName(e.target.value)}
/>
                <input placeholder="Phone" style={styles.input} onChange={(e) => setPhone(e.target.value)} />
               <input placeholder="Zip Code" style={styles.input} onChange={(e) => setZipCode(e.target.value)} />
                <input placeholder="Email" style={styles.input} onChange={(e) => setEmail(e.target.value)} />
                <input type="password" placeholder="Password" style={styles.input} onChange={(e) => setPassword(e.target.value)} />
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
      <div style={styles.container}>
        <div style={styles.card}>
          <h2 style={styles.sectionTitle}>Complete Your Profile</h2>

          <input
            placeholder="First Name"
            value={firstName}
            style={styles.input}
            onChange={(e)=>setFirstName(e.target.value)}
          />

          <input
            placeholder="Last Name"
            value={lastName}
            style={styles.input}
            onChange={(e)=>setLastName(e.target.value)}
          />

          <input
            placeholder="Phone"
            value={phone}
            style={styles.input}
            onChange={(e)=>setPhone(e.target.value)}
          />

          <input
            placeholder="Zip Code"
            value={zipCode}
            style={styles.input}
            onChange={(e)=>setZipCode(e.target.value)}
          />

          <button style={styles.button} onClick={saveProfile}>
            Save & Continue
          </button>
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

          <h2 style={{ color: "#0f3d2e", marginBottom: 10 }}>
            Independent Contractor Agreement
          </h2>

          <div
  onScroll={(e) => {
    const el = e.target;
    if (el.scrollTop + el.clientHeight >= el.scrollHeight - 10) {
      setScrolledToBottom(true);
    }
  }}
  style={{
    maxHeight: 550, // 👈 bigger
    overflowY: "scroll",
    marginBottom: 20,
    fontSize: 15,
    lineHeight: 1.6,
    color: "#222",
    paddingRight: 10
  }}>

            <p style={{ fontWeight: "700", marginTop: 15 }}>MOVEURBULL INDEPENDENT CONTRACTOR AGREEMENT</p>

<p><strong>Last Updated:</strong> April 2026</p>

<p>
This Independent Contractor Agreement (“Agreement”) is entered into between Moveurbull LLC (“Company”) and the individual accepting this agreement (“Contractor”).
</p>

<p><strong>1. Independent Contractor Relationship</strong><br/>
Contractor agrees that they are an independent contractor and not an employee of Moveurbull LLC.<br/>
Nothing in this Agreement shall be construed to create a partnership, joint venture, or employer-employee relationship.<br/>
Contractor is solely responsible for determining how and when to perform services.
</p>

<p><strong>2. Services</strong><br/>
Contractor may accept moving, labor, or related service jobs through the Moveurbull platform.<br/>
Contractor is not required to accept any job and may choose which opportunities to pursue.
</p>

<p><strong>3. Payment</strong><br/>
Contractor will be paid per job based on the agreed hourly rate displayed in the platform.<br/>
Payments may be issued after job completion and may be withheld in cases of:<br/>
- Customer disputes<br/>
- Service complaints<br/>
- Violations of platform rules<br/>
Contractor is responsible for providing accurate payment information.
</p>

<p><strong>4. Taxes</strong><br/>
Contractor acknowledges they are solely responsible for:<br/>
- Federal, state, and local taxes<br/>
- Self-employment taxes<br/>
- Any required filings<br/>
Moveurbull LLC will not withhold taxes or provide employee benefits.
</p>

<p><strong>5. Equipment & Expenses</strong><br/>
Contractor is responsible for providing their own:<br/>
- Transportation<br/>
- Tools<br/>
- Equipment<br/>
Moveurbull LLC is not responsible for any expenses incurred by Contractor.
</p>

<p><strong>6. Liability</strong><br/>
Contractor is solely responsible for any:<br/>
- Damage to property<br/>
- Personal injury<br/>
- Losses caused during a job<br/>
Moveurbull LLC is not liable for Contractor actions.
</p>

<p><strong>7. Conduct</strong><br/>
Contractor agrees to:<br/>
- Act professionally with customers<br/>
- Perform work safely and responsibly<br/>
- Follow all applicable laws<br/>
Moveurbull LLC may remove Contractor from the platform at any time for misconduct.
</p>

<p><strong>8. No Guarantee of Work</strong><br/>
Moveurbull LLC does not guarantee any minimum number of jobs or income.
</p>

<p><strong>9. Termination</strong><br/>
This Agreement may be terminated at any time by either party.
</p>

<p><strong>10. Agreement Acceptance</strong><br/>
By accepting this Agreement, Contractor acknowledges that they:<br/>
- Have read and understood the terms<br/>
- Agree to operate as an independent contractor<br/>
- Accept all responsibilities outlined above
</p>

<p><strong>Contractor Name:</strong> {firstName} {lastName}</p>
<p><strong>Date:</strong> {new Date().toLocaleDateString()}</p>

<p><strong>By clicking “I Agree”, you accept this Agreement electronically.</strong></p>

          </div>
<p style={{ fontSize: 12, opacity: 0.7, marginBottom: 10 }}>
  Please scroll to the bottom to enable acceptance.
</p>
          <button
  style={{
    ...styles.button,
    opacity: scrolledToBottom ? 1 : 0.5,
    cursor: scrolledToBottom ? "pointer" : "not-allowed"
  }}
  disabled={!scrolledToBottom}
  onClick={async () => {
              const { data: userData } = await supabase.auth.getUser();

              await supabase
                .from("movers")
                .update({
                  contract_accepted: true,
                  contract_accepted_at: new Date()
                })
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
        <div style={styles.card}>
          <h2 style={{ color: "#0f3d2e", marginBottom: 10 }}>
            Setup Payments
          </h2>

          <p style={{ marginBottom: 20 }}>
            You must connect your Stripe account to receive payouts.
          </p>

          <button
            style={styles.button}
            onClick={startStripe}
          >
            Connect Stripe
          </button>
        </div>
      </div>
    </div>
  );
}
  return (
    <div style={styles.page}>
   
      <div style={styles.container}>
<div style={styles.topBar}>
  <button style={styles.buttonOutline} onClick={logout}>
    Logout
  </button>
</div>

<h1 style={styles.pageTitle}>Mover Dashboard</h1>

        <div style={styles.tabs}>
          <button style={tab === "dashboard" ? styles.activeTab : styles.tab} onClick={() => setTab("dashboard")}>Dashboard</button>
          <button style={tab === "profile" ? styles.activeTab : styles.tab} onClick={() => setTab("profile")}>Profile</button>
        </div>

        {tab === "dashboard" && (
          <>
            <h2 style={styles.sectionTitle}>Scheduled Jobs</h2>

            {myJobs.map((assignment) => {
              const job = assignment.jobs;
              const totalPay = job.mover_pay_per_hour * job.hours;

              const { date: formattedDate, time: formattedTime } = formatDateTime(job.date, job.time);

return (
  <div key={assignment.id} style={styles.jobCard}>
                  <p style={{ fontWeight: "700" }}>{job.address}</p>
                  <p style={styles.subtle}>📅 {formattedDate} • ⏰ {formattedTime}</p>
                  <p style={styles.subtle}>⏱ {job.hours} hrs • 👥 {job.movers_assigned}/{job.movers_needed}</p>
                  <p style={{ color: "#1e7e34", fontWeight: "700" }}>💵 ${totalPay}</p>
                  {job.notes && <p style={styles.subtle}>📝 {job.notes}</p>}
                </div>
              );
            })}

            <h2 style={styles.sectionTitle}>Available Jobs</h2>

            {jobs.map((job) => {
              const totalPay = job.mover_pay_per_hour * job.hours;

              const { date: formattedDate, time: formattedTime } = formatDateTime(job.date, job.time);

return (
  <div key={job.id} style={styles.jobCard}>
                  <p style={{ fontWeight: "700" }}>{job.address}</p>
                  <p style={styles.subtle}>📅 {formattedDate} • ⏰ {formattedTime}</p>
                  <p style={styles.subtle}>⏱ {job.hours} hrs • 👥 {job.movers_assigned}/{job.movers_needed}</p>
                  <p style={{ color: "#1e7e34", fontWeight: "700" }}>💵 ${totalPay}</p>
                  {job.notes && <p style={styles.subtle}>📝 {job.notes}</p>}

                  <div style={{ display: "flex", gap: 10 }}>
                    <button style={styles.button} onClick={() => requestJob(job.id)}>Request</button>
                    <button style={{ ...styles.button, background: "#ccc", color: "#000" }} onClick={() => passJob(job.id)}>Pass</button>
                  </div>
                </div>
              );
            })}
          </>
        )}

        {tab === "profile" && (
          <div style={styles.card}>
            <h2 style={styles.sectionTitle}>Profile</h2>

           <input
  placeholder="First Name"
  value={firstName}
  style={styles.input}
  onChange={(e)=>setFirstName(e.target.value)}
/>

<input
  placeholder="Last Name"
  value={lastName}
  style={styles.input}
  onChange={(e)=>setLastName(e.target.value)}
/>
            <input value={phone} style={styles.input} onChange={(e)=>setPhone(e.target.value)} />
            <input placeholder="Zip Code" value={zipCode} style={styles.input} onChange={(e)=>setZipCode(e.target.value)} />

            <h3 style={{ marginTop: 20 }}>Availability</h3>

            <div style={{ display: "flex", gap: 10 }}>
              <input type="checkbox" checked={availableToday} onChange={(e)=>setAvailableToday(e.target.checked)} />
              <span>Available Today</span>
            </div>

            <button style={styles.button} onClick={saveProfile}>
              Save Profile
            </button>
          </div>
        )}

      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(to bottom, #0f3d2e, #1f5f46)",
    padding: "0px",
  },
  container: { maxWidth: "1100px", margin: "0 auto", },
  tabs: { display: "flex", gap: 10, marginBottom: 20 },
  tab: { flex: 1, padding: 12, borderRadius: 10, background: "#f5e6b3", border: "2px solid #d4a017", color: "#0f3d2e" },
  activeTab: { flex: 1, padding: 12, borderRadius: 10, background: "#d4a017", color: "#0f3d2e", fontWeight: "600" },
  sectionTitle: {
  textAlign: "center",
  color: "#fff",
  fontSize: "18px",
  fontWeight: "700",
  margin: "20px 0 10px",
  letterSpacing: 0.5,
},
  subtle: { color: "#555", fontSize: "14px" },
  card: { background: "#e8e0d0", padding: 30, borderRadius: 16, maxWidth: 900, margin: "0 auto" },
  jobCard: { background: "#e8e0d0", padding: 16, borderRadius: 12, marginBottom: 10 },
  input: { padding: 10, borderRadius: 8, border: "1px solid #ccc", width:"100%", marginBottom:10 },
  button: { flex:1, padding: 12, borderRadius: 10, background: "#d4a017", border: "none", color:"#0f3d2e", fontWeight:"600" },
  buttonOutline: { padding: 10, borderRadius: 10, border: "2px solid #d4a017", background:"transparent", color:"#fff" },
pageTitle: {
  textAlign: "center",
  color: "#fff",
  fontSize: "30px",
  fontWeight: "900",
  margin: "10px 0 20px",
  letterSpacing: 1,
},};