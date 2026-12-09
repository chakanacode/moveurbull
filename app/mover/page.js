"use client";
import { useEffect, useState } from "react";
import { Toaster, toast } from "react-hot-toast";
import { supabase } from "@/lib/supabase";
import MoverJobCard from "@/components/MoverJobCard";
import { PinIcon, FlagIcon, ClockIcon, UsersIcon, NoteIcon, CopyIcon, DirectionsIcon, CalendarIcon } from "@/components/MoverIcons";
import styles from "./mover.module.css";
import { BecomeABullAuth, MoverOnboarding, ApplicationStatusScreen, SetupRequiredScreen } from "@/components/mover/MoverJoin";

// JSON headers carrying the signed-in mover's session token (server routes
// identify the mover from it, never from the request body).
async function authHeaders() {
  const { data } = await supabase.auth.getSession();
  return { "Content-Type": "application/json", Authorization: `Bearer ${data?.session?.access_token || ""}` };
}

export default function MoverPage() {
  const [school, setSchool] = useState("");
  const [major, setMajor] = useState("");
  const [graduationYear, setGraduationYear] = useState("");

  const formatDateTime = (date, time) => {
    if (!date || !time) return { date: "TBD", time: "TBD" };
    const dt = new Date(`${date}T${time}`);
    return {
      date: dt.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }),
      time: dt.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }),
    };
  };

  const openMaps = (start, end) => {
    if (!start) return;
    const isIOS = typeof window !== "undefined" && /iPad|iPhone|iPod/.test(navigator.userAgent || "");

    let url = "";
    if (start && end && start !== "TBD" && end !== "TBD") {
      url = `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(start)}&destination=${encodeURIComponent(end)}`;
    } else {
      url = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(start)}`;
    }

    if (isIOS && (!end || end === "TBD")) {
      window.open(`maps://?q=${encodeURIComponent(start)}`, "_blank");
    } else {
      window.open(url, "_blank");
    }
  };

  const copyAddress = async (address) => {
    if (!address) return;
    try {
      await navigator.clipboard.writeText(address);
      toast.success("Address copied");
    } catch {
      toast.error("Couldn't copy address");
    }
  };

  const [user, setUser] = useState(null);
  const [jobs, setJobs] = useState([]);
  const [myJobs, setMyJobs] = useState([]);
  const [stripeReady, setStripeReady] = useState(false);
  const [pendingJobs, setPendingJobs] = useState([]);
  const [tab, setTab] = useState("dashboard");
  // Mover application state (see components/mover/MoverJoin.jsx and
  // supabase/migrations/20261115_mover_applications.sql). Only 'approved'
  // movers get the dashboard below; everyone else sees onboarding or their
  // application status instead.
  const [hasProfile, setHasProfile] = useState(false);
  const [applicationStatus, setApplicationStatus] = useState(null);
  const [onboardingDone, setOnboardingDone] = useState(false);
  const [reviewNote, setReviewNote] = useState("");
  const [resubmitting, setResubmitting] = useState(false);
  // Unified filter for the single job board — Available / Pending /
  // Scheduled / In Progress / Completed all live as tabs over one list now,
  // instead of Available Moves sitting in its own column beside Next Move.
  const [filter, setFilter] = useState("scheduled");
  // Tracks which single action (by a unique key like `request-123`) is
  // currently in flight, so its button can disable itself and nothing else
  // can be double-submitted while waiting on Supabase.
  const [pendingAction, setPendingAction] = useState(null);

  const [contractAccepted, setContractAccepted] = useState(false);
  const [backgroundCleared, setBackgroundCleared] = useState(false);
  const [showContractModal, setShowContractModal] = useState(false);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [phone, setPhone] = useState("");
  const [zipCode, setZipCode] = useState("");
  const [availableToday, setAvailableToday] = useState(false);
  // Baseline profile values as last loaded/saved from Supabase — compared
  // against the live form state to know whether there are unsaved changes,
  // and to reset that comparison after a successful save without touching
  // the visible field values themselves.
  const [profileSnapshot, setProfileSnapshot] = useState(null);
  const [profileErrors, setProfileErrors] = useState({});
  const [savingProfile, setSavingProfile] = useState(false);
  const [scrolledToBottom, setScrolledToBottom] = useState(false);
  const [loading, setLoading] = useState(true);

  const [secondsTicker, setSecondsTicker] = useState(Date.now());

  useEffect(() => {
    init();
    const interval = setInterval(() => setSecondsTicker(Date.now()), 1000);
    return () => clearInterval(interval);
  }, []);

  const init = async () => {
    setLoading(true);
    const { data: { session } } = await supabase.auth.getSession();
    let currentUser = session?.user;
    if (!currentUser) {
      const { data } = await supabase.auth.getUser();
      currentUser = data?.user;
    }
    setUser(currentUser);

    if (currentUser) {
      const profile = await fetchProfile(currentUser.id, currentUser.email);
      // Rows from before the application migration have no status column
      // yet — treat them as the already-approved movers they are.
      const status = profile ? (profile.application_status ?? "approved") : null;
      setHasProfile(Boolean(profile));
      setApplicationStatus(status);
      setOnboardingDone(Boolean(profile?.onboarding_completed_at) || profile?.application_status === undefined);
      setReviewNote(profile?.review_note || "");
      setResubmitting(false);
      if (status !== "approved") {
        setLoading(false);
        return;
      }
      await fetchMyJobs(currentUser.id);
      await fetchPendingJobs(currentUser.id);
      await fetchJobs(currentUser.id);
      await checkStripe(currentUser.id);
    }
    setLoading(false);
  };

  const clearProfileError = (field) => {
    setProfileErrors((prev) => (prev[field] ? { ...prev, [field]: undefined } : prev));
  };

  const handlePhoneChange = (e) => {
    let input = e.target.value.replace(/\D/g, '');
    if (input.length > 10) input = input.slice(0, 10);
    let formatted = input;
    if (input.length > 6) formatted = `(${input.slice(0, 3)}) ${input.slice(3, 6)}-${input.slice(6)}`;
    else if (input.length > 3) formatted = `(${input.slice(0, 3)}) ${input.slice(3)}`;
    else if (input.length > 0) formatted = `(${input}`;
    setPhone(formatted);
    clearProfileError("phone");
  };

  const getCountdown = (date, time) => {
    if (!date || !time) return "Time TBD";
    const target = new Date(`${date}T${time}`).getTime();
    const diff = target - secondsTicker;

    if (diff <= 0) return "MOVE TIME!";

    const d = Math.floor(diff / (1000 * 60 * 60 * 24));
    const h = Math.floor((diff / (1000 * 60 * 60)) % 24);
    const m = Math.floor((diff / 1000 / 60) % 60);
    const s = Math.floor((diff / 1000) % 60);

    if (d > 0) return `${d} days, ${h} hrs, ${m} mins`;
    return `${h} hrs, ${m} mins, ${s} secs`;
  };

  const getElapsedTime = (startedAtString) => {
    if (!startedAtString) return "00:00:00";
    const start = new Date(startedAtString).getTime();
    const elapsedMs = Math.max(0, Date.now() - start);
    const secs = Math.floor((elapsedMs / 1000) % 60);
    const mins = Math.floor((elapsedMs / (1000 * 60)) % 60);
    const hrs = Math.floor(elapsedMs / (1000 * 60 * 60));
    return [hrs.toString().padStart(2, "0"), mins.toString().padStart(2, "0"), secs.toString().padStart(2, "0")].join(":");
  };

  const getCompletedDuration = (startedAtString, completedAtString) => {
    if (!startedAtString || !completedAtString) return "N/A";
    const start = new Date(startedAtString).getTime();
    const end = new Date(completedAtString).getTime();
    const elapsedMs = Math.max(0, end - start);
    const secs = Math.floor((elapsedMs / 1000) % 60);
    const mins = Math.floor((elapsedMs / (1000 * 60)) % 60);
    const hrs = Math.floor(elapsedMs / (1000 * 60 * 60));
    return [hrs.toString().padStart(2, "0"), mins.toString().padStart(2, "0"), secs.toString().padStart(2, "0")].join(":");
  };

  const updateJobLifecycle = async (assignmentId, nextStatus) => {
    const key = `lifecycle-${assignmentId}`;
    if (pendingAction) return;
    setPendingAction(key);
    const updateData = { tracking_status: nextStatus };
    if (nextStatus === "in_progress") updateData.started_at = new Date().toISOString();
    else if (nextStatus === "completed") updateData.completed_at = new Date().toISOString();

    const { error } = await supabase.from("job_assignments").update(updateData).eq("id", assignmentId);
    if (error) toast.error("Status update failed: " + error.message);
    else if (user) await fetchMyJobs(user.id);
    setPendingAction(null);
  };

  const checkStripe = async (userId) => {
    void userId; // the server reads the mover from the session token
    const res = await fetch("/api/stripe/status", { method: "POST", headers: await authHeaders(), body: "{}" });
    const data = await res.json();
    setStripeReady(data.onboarded);
  };

  const startStripe = async () => {
    const res = await fetch("/api/stripe/connect", { method: "POST", headers: await authHeaders(), body: "{}" });
    const data = await res.json().catch(() => ({}));
    if (data.url) window.location.href = data.url;
    else toast.error(data.error || "Stripe onboarding failed");
  };

  // Opens the mover's own Stripe Express dashboard (payouts, bank details).
  const openStripeDashboard = async () => {
    const res = await fetch("/api/stripe/dashboard", { method: "POST", headers: await authHeaders(), body: "{}" });
    const data = await res.json().catch(() => ({}));
    if (data.url) window.open(data.url, "_blank", "noopener");
    else toast.error(data.error || "Couldn't open Stripe right now.");
  };

  const fetchProfile = async (userId, userEmail) => {
    const { data } = await supabase.from("movers").select("*").eq("user_id", userId).single();
    if (data) {
      if (!data.email && userEmail) {
        await supabase.from("movers").update({ email: userEmail }).eq("user_id", userId);
        data.email = userEmail;
      }
      setFirstName(data.first_name || "");
      setLastName(data.last_name || "");
      setPhone(data.phone || "");
      setZipCode(data.zip_code || "");
      setAvailableToday(data.available_today || false);
      setContractAccepted(data.contract_accepted || false);
      setBackgroundCleared(data.background_cleared || false);
      setSchool(data.school || "");
      setMajor(data.major || "");
      setGraduationYear(data.graduation_year || "");
      setProfileSnapshot({
        firstName: data.first_name || "",
        lastName: data.last_name || "",
        phone: data.phone || "",
        zipCode: data.zip_code || "",
        availableToday: data.available_today || false,
        school: data.school || "",
        major: data.major || "",
        graduationYear: data.graduation_year || "",
      });
    }
    return data || null;
  };

  const fetchJobs = async (userId) => {
    const { data: jobsData } = await supabase.from("jobs").select("*");
    const { data: myRequests } = await supabase.from("job_requests").select("job_id").eq("mover_id", userId);

    const requestedIds = (myRequests || []).map(r => r.job_id);
    const now = new Date();

    let filtered = (jobsData || []).filter((job) => {
      if (requestedIds.includes(job.id)) return false;
      if (job.movers_assigned >= job.movers_needed) return false;
      const mDate = job.move_date || job.date;
      const mTime = job.move_time || job.time;
      if (!mDate || !mTime) return false;
      const jobTime = new Date(`${mDate}T${mTime}`);
      if (jobTime < now) return false;
      return true;
    });

    filtered.sort((a, b) => {
      const dateA = new Date(`${a.move_date || a.date}T${a.move_time || a.time}`);
      const dateB = new Date(`${b.move_date || b.date}T${b.move_time || b.time}`);
      if (a.zip_code === zipCode && b.zip_code !== zipCode) return -1;
      if (b.zip_code === zipCode && a.zip_code !== zipCode) return 1;
      return dateA - dateB;
    });
    setJobs(filtered);
  };

  const fetchMyJobs = async (userId) => {
    const { data: assignments } = await supabase.from("job_assignments").select("*").eq("mover_id", userId);
    if (!assignments || assignments.length === 0) {
      setMyJobs([]);
      return;
    }
    const jobIds = assignments.map(a => a.job_id);
    const { data: jobsData } = await supabase.from("jobs").select("*").in("id", jobIds);
    const fullAssignments = assignments.map(a => ({
      ...a,
      jobs: (jobsData || []).find(j => j.id === a.job_id)
    })).filter(a => a.jobs);

    setMyJobs(fullAssignments);
  };

  const fetchPendingJobs = async (userId) => {
    const { data: requests } = await supabase.from("job_requests").select("*").eq("mover_id", userId).eq("status", "pending");
    if (!requests || requests.length === 0) {
      setPendingJobs([]);
      return;
    }

    // BULLETPROOF: Pull all jobs locally so we don't rely on strict Foreign Keys to render
    const { data: allJobsData } = await supabase.from("jobs").select("*");

    const fullRequests = requests.map(req => {
      const matchedJob = (allJobsData || []).find(j => String(j.id) === String(req.job_id));
      return {
        ...req,
        jobs: matchedJob
      };
    }).filter(req => req.jobs);

    setPendingJobs(fullRequests);
  };

  // Keep the board in sync without a manual reload: any job posted/edited/
  // claimed by another mover, or any change an admin makes to this mover's
  // own requests/assignments (approving a request, advancing tracking_status,
  // etc.), re-runs the same fetch functions the initial load already uses —
  // no new data shape, just re-triggered on change instead of only on mount.
  // While an application is pending, flip straight to the dashboard (or the
  // rejection screen) the moment an admin reviews it.
  useEffect(() => {
    if (!user || !applicationStatus || applicationStatus === "approved") return;
    const sub = supabase
      .channel(`mover-application-${user.id}`)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "movers", filter: `user_id=eq.${user.id}` }, (payload) => {
        if (payload.new?.application_status && payload.new.application_status !== applicationStatus) init();
      })
      .subscribe();
    return () => {
      supabase.removeChannel(sub);
    };
  }, [user, applicationStatus]);

  useEffect(() => {
    if (!user || applicationStatus !== "approved") return;

    const jobsSub = supabase
      .channel(`mover-jobs-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "jobs" }, () => {
        fetchJobs(user.id);
        fetchMyJobs(user.id);
      })
      .subscribe();

    const requestsSub = supabase
      .channel(`mover-requests-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "job_requests", filter: `mover_id=eq.${user.id}` }, () => {
        fetchPendingJobs(user.id);
        fetchJobs(user.id);
      })
      .subscribe();

    const assignmentsSub = supabase
      .channel(`mover-assignments-${user.id}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "job_assignments", filter: `mover_id=eq.${user.id}` }, () => {
        fetchMyJobs(user.id);
      })
      .subscribe();

    return () => {
      supabase.removeChannel(jobsSub);
      supabase.removeChannel(requestsSub);
      supabase.removeChannel(assignmentsSub);
    };
  }, [user, applicationStatus]);

  const logout = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setHasProfile(false);
    setApplicationStatus(null);
    setOnboardingDone(false);
    setResubmitting(false);
  };

  const requestJob = async (jobId) => {
    const key = `request-${jobId}`;
    if (pendingAction) return;
    setPendingAction(key);
    const { data: authData } = await supabase.auth.getUser();
    const currentUserId = authData?.user?.id;
    if (!currentUserId) { setPendingAction(null); return; }

    const { error } = await supabase.from("job_requests").insert([{ job_id: jobId, mover_id: currentUserId, status: "pending" }]);
    if (error) {
      toast.error("Failed to request move: " + error.message);
    } else {
      toast.success("Move requested! It's now pending admin approval.");
      await fetchPendingJobs(currentUserId);
      await fetchJobs(currentUserId);
      setFilter("pending");
    }
    setPendingAction(null);
  };

  const passJob = async (jobId) => {
    const key = `pass-${jobId}`;
    if (pendingAction) return;
    setPendingAction(key);
    const { data: authData } = await supabase.auth.getUser();
    const currentUserId = authData?.user?.id;
    if (!currentUserId) { setPendingAction(null); return; }
    await supabase.from("job_requests").insert([{ job_id: jobId, mover_id: currentUserId, status: "rejected" }]);
    await fetchJobs(currentUserId);
    setPendingAction(null);
  };

  const cancelRequest = async (reqId) => {
    if (!window.confirm("Cancel your request for this move?")) return;
    const key = `cancel-${reqId}`;
    if (pendingAction) return;
    setPendingAction(key);
    const { error } = await supabase.from("job_requests").delete().eq("id", reqId);
    if (error) {
      toast.error("Error canceling: " + error.message);
    } else {
      toast.success("Request canceled");
      await fetchPendingJobs(user?.id);
      await fetchJobs(user?.id);
    }
    setPendingAction(null);
  };

  const validateProfile = () => {
    const errors = {};
    if (!firstName.trim()) errors.firstName = "First name is required";
    if (!lastName.trim()) errors.lastName = "Last name is required";
    if (!phone.trim()) errors.phone = "Phone number is required";
    else if (!/^\(\d{3}\) \d{3}-\d{4}$/.test(phone)) errors.phone = "Enter a complete 10-digit phone number";
    if (!zipCode.trim()) errors.zipCode = "ZIP code is required";
    else if (!/^\d{5}(-\d{4})?$/.test(zipCode.trim())) errors.zipCode = "Enter a valid 5-digit ZIP code";
    return errors;
  };

  const saveProfile = async () => {
    if (savingProfile) return;

    const errors = validateProfile();
    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) {
      toast.error("Please fix the highlighted fields.");
      return;
    }

    setSavingProfile(true);
    const { data: userData } = await supabase.auth.getUser();
    const { error } = await supabase.from("movers").update({
      first_name: firstName,
      last_name: lastName,
      phone,
      zip_code: zipCode,
      available_today: availableToday,
      school,
      major,
      graduation_year: graduationYear
    }).eq("user_id", userData.user.id);

    if (error) {
      toast.error("Failed to save profile: " + error.message);
    } else {
      toast.success("Profile updated!");
      // Reset the dirty-comparison baseline to the values just saved —
      // doesn't touch the visible fields, so nothing the mover typed is lost
      // or reset.
      setProfileSnapshot({ firstName, lastName, phone, zipCode, availableToday, school, major, graduationYear });
    }
    setSavingProfile(false);
  };

  if (loading) {
    return (
      <div className={styles.page}>
        <Toaster position="top-right" />
        <div className={styles.container}>
          <div className={styles.card}>
            <h2 style={{ color: "#12261d", textAlign: "center" }}>Loading your Moveboard...</h2>
          </div>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className={styles.page}>
        <Toaster position="top-right" />
        <BecomeABullAuth onAuthenticated={init} />
      </div>
    );
  }

  if (!hasProfile) {
    return (
      <div className={styles.page}>
        <Toaster position="top-right" />
        <SetupRequiredScreen onLogout={logout} />
      </div>
    );
  }

  if (applicationStatus !== "approved") {
    const needsProfile = !onboardingDone || resubmitting;
    return (
      <div className={styles.page}>
        <Toaster position="top-right" />
        {needsProfile ? (
          <MoverOnboarding
            firstName={firstName}
            resubmitting={resubmitting || applicationStatus === "rejected"}
            reviewNote={reviewNote}
            onSubmitted={init}
            onLogout={logout}
          />
        ) : (
          <ApplicationStatusScreen
            status={applicationStatus}
            firstName={firstName}
            reviewNote={reviewNote}
            onResubmit={() => setResubmitting(true)}
            onLogout={logout}
          />
        )}
      </div>
    );
  }

  const completedTasks = (contractAccepted ? 1 : 0) + (stripeReady ? 1 : 0);
  const isOnboarding = completedTasks < 2;
  const isPendingBackground = completedTasks === 2 && !backgroundCleared;
  const isFullyCleared = completedTasks === 2 && backgroundCleared;

  const sortedMyJobs = [...myJobs].sort((a, b) => {
    if (!a.jobs || !b.jobs) return 0;
    const dateA = new Date(`${a.jobs.move_date || a.jobs.date}T${a.jobs.move_time || a.jobs.time}`);
    const dateB = new Date(`${b.jobs.move_date || b.jobs.date}T${b.jobs.move_time || b.jobs.time}`);
    return dateA - dateB;
  });

  // A move is finished once the mover completes it; "paid_out" (set by the
  // operator after paying them) is finished too, not a new upcoming move.
  const isFinished = (assignment) => assignment.tracking_status === "completed" || assignment.tracking_status === "paid_out";
  const nextMove = sortedMyJobs.find(assignment => !isFinished(assignment));
  const otherActiveAssignments = sortedMyJobs.filter(assignment => assignment.id !== (nextMove ? nextMove.id : null) && !isFinished(assignment));
  // "In Progress" reuses the tracking_status values the timer already writes
  // (en_route / in_progress) — just surfaced as its own job-board tab now,
  // instead of being lumped into "Scheduled" with not-yet-started moves.
  const scheduledMovesList = otherActiveAssignments.filter(a => !a.tracking_status || a.tracking_status === "assigned");
  const inProgressMovesList = otherActiveAssignments.filter(a => a.tracking_status === "en_route" || a.tracking_status === "in_progress");
  const completedMovesList = sortedMyJobs.filter(isFinished);
  const upcomingAssignmentsCount = sortedMyJobs.filter(a => !isFinished(a)).length;

  const filterCounts = {
    available: jobs.length,
    pending: pendingJobs.length,
    scheduled: scheduledMovesList.length,
    in_progress: inProgressMovesList.length,
    completed: completedMovesList.length,
  };

  const jobTabs = [
    { key: "available", label: "Available" },
    { key: "pending", label: "Pending" },
    { key: "scheduled", label: "Scheduled" },
    { key: "in_progress", label: "In Progress" },
    { key: "completed", label: "Completed" },
  ];

  const nextMoveStatusMeta = nextMove && (
    (!nextMove.tracking_status || nextMove.tracking_status === "assigned")
      ? { label: "Assigned — Waiting to Start", tone: "scheduled" }
      : nextMove.tracking_status === "en_route"
      ? { label: "En Route", tone: "active" }
      : { label: "In Progress", tone: "active" }
  );

  const isProfileDirty = Boolean(profileSnapshot) && (
    firstName !== profileSnapshot.firstName ||
    lastName !== profileSnapshot.lastName ||
    phone !== profileSnapshot.phone ||
    zipCode !== profileSnapshot.zipCode ||
    availableToday !== profileSnapshot.availableToday ||
    school !== profileSnapshot.school ||
    major !== profileSnapshot.major ||
    graduationYear !== profileSnapshot.graduationYear
  );

  const moverInitials = `${(firstName || "").charAt(0)}${(lastName || "").charAt(0)}`.toUpperCase() || "?";

  return (
    <div className={styles.page}>
      <Toaster position="top-right" />
      <style>{`input::placeholder { color: #666666 !important; opacity: 1 !important; }`}</style>

      <div className={styles.container}>
        <div className={styles.dashboardHeader}>
          <div>
            <h1 className={styles.dashboardHeading}>Mover Dashboard</h1>
            {tab === "dashboard" && isOnboarding && (
              <p className={styles.dashboardSubheading}>Complete setup to unlock the job board ({completedTasks}/2)</p>
            )}
            {tab === "dashboard" && isPendingBackground && (
              <p className={styles.dashboardSubheading}>Your background check is in review</p>
            )}
            {tab === "profile" && (
              <p className={styles.dashboardSubheading}>Update your contact and academic info</p>
            )}
          </div>
          <div className={styles.headerActions}>
            <button className={tab === "dashboard" ? styles.navButtonActive : styles.navButton} onClick={() => setTab("dashboard")}>Dashboard</button>
            <button className={tab === "profile" ? styles.navButtonActive : styles.navButton} onClick={() => setTab("profile")}>Profile</button>
            <button className={styles.navButton} onClick={logout}>Logout</button>
          </div>
        </div>

        {tab === "dashboard" && (
          <div className={styles.dashboardBody}>

            {isOnboarding && (
              <div className={styles.card}>
                <h2 className={styles.sectionHeading}>Complete your setup to access moves</h2>
                <div className={contractAccepted ? styles.onboardingTaskDone : styles.onboardingTask} onClick={() => !contractAccepted && setShowContractModal(true)}>
                  <div>
                    <h3 style={{ margin: "0 0 5px 0", color: "#12261d" }}>1. Independent Contractor Agreement</h3>
                    <p style={{ margin: 0, color: "#555", fontSize: "14px" }}>Review and sign your contractor agreement to proceed.</p>
                  </div>
                  <div className={contractAccepted ? styles.onboardingStatusDone : styles.onboardingStatus}>{contractAccepted ? "Complete" : "Start"}</div>
                </div>
                <div className={stripeReady ? styles.onboardingTaskDone : styles.onboardingTask} style={{ marginTop: "15px" }} onClick={() => !stripeReady && startStripe()}>
                  <div>
                    <h3 style={{ margin: "0 0 5px 0", color: "#12261d" }}>2. Connect Bank Account (Stripe)</h3>
                    <p style={{ margin: 0, color: "#555", fontSize: "14px" }}>Set up your account securely to receive direct deposits for jobs.</p>
                  </div>
                  <div className={stripeReady ? styles.onboardingStatusDone : styles.onboardingStatus}>{stripeReady ? "Complete" : "Start"}</div>
                </div>
              </div>
            )}

            {isPendingBackground && (
              <div className={styles.pendingBackgroundCard}>
                <h2 style={{ color: "#12261d", fontSize: "28px", marginBottom: "15px" }}>Thanks, {firstName}!</h2>
                <p style={{ color: "#333", fontSize: "16px", lineHeight: "1.6", maxWidth: "600px", margin: "0 auto" }}>
                  Your profile is complete. We&apos;re currently reviewing your background check and will follow up shortly.
                  Once approved, you&apos;ll unlock full access to the Moveboard here.
                </p>
              </div>
            )}

            {isFullyCleared && (
              <>
                <div className={styles.summaryGrid}>
                  <div className={styles.summaryCard}>
                    <span className={styles.summaryLabel}>Next Scheduled Move</span>
                    {nextMove ? (
                      <>
                        <span className={styles.summaryValue}>{formatDateTime(nextMove.jobs.move_date || nextMove.jobs.date, nextMove.jobs.move_time || nextMove.jobs.time).date}</span>
                        <span className={styles.summarySub}>{formatDateTime(nextMove.jobs.move_date || nextMove.jobs.date, nextMove.jobs.move_time || nextMove.jobs.time).time}</span>
                      </>
                    ) : (
                      <span className={styles.summaryValue}>None scheduled</span>
                    )}
                  </div>
                  <div className={styles.summaryCard}>
                    <span className={styles.summaryLabel}>Pending Requests</span>
                    <span className={styles.summaryValue}>{filterCounts.pending}</span>
                  </div>
                  <div className={styles.summaryCard}>
                    <span className={styles.summaryLabel}>Upcoming Assignments</span>
                    <span className={styles.summaryValue}>{upcomingAssignmentsCount}</span>
                  </div>
                </div>

                {nextMove && nextMove.jobs ? (
                  <div className={styles.nextMoveCard}>
                    <div className={styles.nextMoveHeader}>
                      <h2 className={styles.nextMoveBadge}>UR Next Move</h2>
                      <div className={styles.nextMoveStatusRow}>
                        <span className={`${styles.nextMoveStatusBadge} ${nextMoveStatusMeta.tone === "active" ? styles.toneActive : styles.toneScheduled}`}>
                          {nextMoveStatusMeta.label}
                        </span>
                        <div className={styles.nextMoveCountdown}>
                          {getCountdown(nextMove.jobs.move_date || nextMove.jobs.date, nextMove.jobs.move_time || nextMove.jobs.time)}
                        </div>
                      </div>
                    </div>

                    <div className={styles.nextMoveGrid}>
                      <div className={styles.nextMoveInfo}>
                        <div className={styles.nextMoveMetaGrid}>
                          <div className={styles.nextMoveMetaItem}>
                            <span className={styles.nextMoveMetaLabel}><CalendarIcon width={12} height={12} /> Date</span>
                            <span className={styles.nextMoveMetaValue}>{formatDateTime(nextMove.jobs.move_date || nextMove.jobs.date, nextMove.jobs.move_time || nextMove.jobs.time).date}</span>
                          </div>
                          <div className={styles.nextMoveMetaItem}>
                            <span className={styles.nextMoveMetaLabel}><ClockIcon width={12} height={12} /> Start Time</span>
                            <span className={styles.nextMoveMetaValue}>{formatDateTime(nextMove.jobs.move_date || nextMove.jobs.date, nextMove.jobs.move_time || nextMove.jobs.time).time}</span>
                          </div>
                          <div className={styles.nextMoveMetaItem}>
                            <span className={styles.nextMoveMetaLabel}><ClockIcon width={12} height={12} /> Est. Duration</span>
                            <span className={styles.nextMoveMetaValue}>{nextMove.jobs.hours ? `${nextMove.jobs.hours} hrs` : "TBD"}</span>
                          </div>
                          <div className={styles.nextMoveMetaItem}>
                            <span className={styles.nextMoveMetaLabel}><UsersIcon width={12} height={12} /> Crew</span>
                            <span className={styles.nextMoveMetaValue}>{nextMove.jobs.movers_assigned ?? 0}/{nextMove.jobs.movers_needed ?? "?"} assigned</span>
                          </div>
                        </div>

                        <div className={styles.nextMoveLocations}>
                          <div className={styles.nextMoveLocationRow}>
                            <PinIcon className={styles.nextMoveLocationIcon} />
                            <span className={styles.nextMoveLocationText}>{nextMove.jobs.pickup_address || nextMove.jobs.address || "Address not provided"}</span>
                            <div className={styles.nextMoveLocationActions}>
                              <button type="button" className={styles.iconBtn} aria-label="Copy starting address" onClick={() => copyAddress(nextMove.jobs.pickup_address || nextMove.jobs.address)}>
                                <CopyIcon width={14} height={14} />
                              </button>
                              <button type="button" className={styles.iconBtn} aria-label="Get directions" onClick={() => openMaps(nextMove.jobs.pickup_address || nextMove.jobs.address, null)}>
                                <DirectionsIcon width={14} height={14} />
                              </button>
                            </div>
                          </div>
                          <div className={styles.nextMoveLocationRow}>
                            <FlagIcon className={styles.nextMoveLocationIcon} />
                            <span className={`${styles.nextMoveLocationText} ${(nextMove.jobs.dropoff_address || nextMove.jobs.second_address) ? "" : styles.nextMoveLocationTextMuted}`}>
                              {nextMove.jobs.dropoff_address || nextMove.jobs.second_address || "Destination not provided"}
                            </span>
                            {(nextMove.jobs.dropoff_address || nextMove.jobs.second_address) && (
                              <div className={styles.nextMoveLocationActions}>
                                <button type="button" className={styles.iconBtn} aria-label="Copy destination address" onClick={() => copyAddress(nextMove.jobs.dropoff_address || nextMove.jobs.second_address)}>
                                  <CopyIcon width={14} height={14} />
                                </button>
                                <button type="button" className={styles.iconBtn} aria-label="Get directions" onClick={() => openMaps(nextMove.jobs.pickup_address || nextMove.jobs.address, nextMove.jobs.dropoff_address || nextMove.jobs.second_address)}>
                                  <DirectionsIcon width={14} height={14} />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {nextMove.jobs.notes && (
                          <div className={styles.nextMoveNotes}>
                            <NoteIcon width={14} height={14} className={styles.nextMoveNotesIcon} />
                            <p className={styles.nextMoveNotesText}>{nextMove.jobs.notes}</p>
                          </div>
                        )}
                      </div>

                      <div className={styles.nextMoveActionCol}>
                        <div className={styles.nextMoveEarnings}>
                          <span className={styles.nextMoveEarningsLabel}>Estimated Payout</span>
                          <span className={styles.nextMoveEarningsAmount}>${(nextMove.jobs.mover_pay_per_hour || 20) * (nextMove.jobs.hours || 0)}</span>
                          <span className={styles.nextMoveEarningsCalc}>${nextMove.jobs.mover_pay_per_hour || 20}/hr &times; {nextMove.jobs.hours || 0} hrs</span>
                          <span className={styles.nextMoveEarningsTips}>+ tips, not guaranteed</span>
                        </div>

                        <div style={{ width: "100%" }}>
                          {(!nextMove.tracking_status || nextMove.tracking_status === "assigned") && (
                            <button
                              className={styles.nextMoveActionBtn}
                              disabled={pendingAction === `lifecycle-${nextMove.id}`}
                              onClick={() => updateJobLifecycle(nextMove.id, "en_route")}
                            >
                              {pendingAction === `lifecycle-${nextMove.id}` ? "Updating…" : "Head to Location"}
                            </button>
                          )}
                          {nextMove.tracking_status === "en_route" && (
                            <button
                              className={`${styles.nextMoveActionBtn} ${styles.nextMoveActionBtnDark}`}
                              disabled={pendingAction === `lifecycle-${nextMove.id}`}
                              onClick={() => updateJobLifecycle(nextMove.id, "in_progress")}
                            >
                              {pendingAction === `lifecycle-${nextMove.id}` ? "Updating…" : "Arrived — Start Job"}
                            </button>
                          )}
                          {nextMove.tracking_status === "in_progress" && (
                            <div style={{ display: "flex", flexDirection: "column", gap: 12, width: "100%" }}>
                              <div className={styles.liveTimerBadge}><span className={styles.redDot} /> {getElapsedTime(nextMove.started_at)}</div>
                              <button
                                className={`${styles.nextMoveActionBtn} ${styles.nextMoveActionBtnDanger}`}
                                disabled={pendingAction === `lifecycle-${nextMove.id}`}
                                onClick={() => { if (window.confirm("Finish this move? This will stop the timer and lock in billable time.")) updateJobLifecycle(nextMove.id, "completed"); }}
                              >
                                {pendingAction === `lifecycle-${nextMove.id}` ? "Updating…" : "Finish Move"}
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className={styles.card} style={{ textAlign: "center" }}>
                    <p style={{ margin: 0, color: "#12261d" }}>No upcoming moves scheduled. Check the Available tab below to pick up a job.</p>
                  </div>
                )}

                <div className={styles.jobBoard}>
                  <div className={styles.jobBoardTabs}>
                    {jobTabs.map(({ key, label }) => (
                      <button
                        key={key}
                        className={filter === key ? styles.jobBoardTabActive : styles.jobBoardTab}
                        onClick={() => setFilter(key)}
                      >
                        {label} <span className={styles.jobBoardTabCount}>{filterCounts[key]}</span>
                      </button>
                    ))}
                  </div>

                  <div className={styles.jobList}>
                    {filter === "available" && (
                      jobs.length === 0 ? <p className={styles.emptyState}>No open moves available right now.</p> :
                      jobs.map((job) => (
                        <MoverJobCard
                          key={job.id}
                          job={job}
                          statusLabel="Available"
                          statusTone="available"
                          payLabel="Potential Earnings"
                          hourlyPay={job.mover_pay_per_hour || 20}
                          onOpenMaps={openMaps}
                          onCopyAddress={copyAddress}
                          formatDateTime={formatDateTime}
                        >
                          <button className={styles.buttonClient} style={{ flex: 2 }} disabled={pendingAction === `request-${job.id}`} onClick={() => requestJob(job.id)}>
                            {pendingAction === `request-${job.id}` ? "Requesting…" : "Request"}
                          </button>
                          <button className={styles.buttonMuted} style={{ flex: 1 }} disabled={pendingAction === `pass-${job.id}`} onClick={() => passJob(job.id)}>
                            {pendingAction === `pass-${job.id}` ? "Passing…" : "Pass"}
                          </button>
                        </MoverJobCard>
                      ))
                    )}

                    {filter === "pending" && (
                      pendingJobs.length === 0 ? <p className={styles.emptyState}>No pending requests.</p> :
                      pendingJobs.map((req) => {
                        const job = req.jobs;
                        if (!job) return null;
                        return (
                          <MoverJobCard
                            key={req.id}
                            job={job}
                            statusLabel="Pending Approval"
                            statusTone="pending"
                            payLabel="Potential Earnings"
                            hourlyPay={job.mover_pay_per_hour || 20}
                            onOpenMaps={openMaps}
                            onCopyAddress={copyAddress}
                            formatDateTime={formatDateTime}
                          >
                            <button className={styles.buttonDanger} disabled={pendingAction === `cancel-${req.id}`} onClick={() => cancelRequest(req.id)}>
                              {pendingAction === `cancel-${req.id}` ? "Canceling…" : "Cancel Request"}
                            </button>
                          </MoverJobCard>
                        );
                      })
                    )}

                    {filter === "scheduled" && (
                      scheduledMovesList.length === 0 ? <p className={styles.emptyState}>No additional scheduled moves.</p> :
                      scheduledMovesList.map((assignment) => {
                        const job = assignment.jobs;
                        if (!job) return null;
                        return (
                          <MoverJobCard
                            key={assignment.id}
                            job={job}
                            statusLabel="Scheduled"
                            statusTone="scheduled"
                            payLabel="Estimated Earnings"
                            hourlyPay={job.mover_pay_per_hour || 20}
                            onOpenMaps={openMaps}
                            onCopyAddress={copyAddress}
                            formatDateTime={formatDateTime}
                          />
                        );
                      })
                    )}

                    {filter === "in_progress" && (
                      inProgressMovesList.length === 0 ? <p className={styles.emptyState}>No moves in progress right now.</p> :
                      inProgressMovesList.map((assignment) => {
                        const job = assignment.jobs;
                        if (!job) return null;
                        return (
                          <MoverJobCard
                            key={assignment.id}
                            job={job}
                            statusLabel={assignment.tracking_status === "en_route" ? "En Route" : "In Progress"}
                            statusTone="active"
                            payLabel="Estimated Earnings"
                            hourlyPay={job.mover_pay_per_hour || 20}
                            onOpenMaps={openMaps}
                            onCopyAddress={copyAddress}
                            formatDateTime={formatDateTime}
                          />
                        );
                      })
                    )}

                    {filter === "completed" && (
                      completedMovesList.length === 0 ? <p className={styles.emptyState}>No completed moves yet.</p> :
                      completedMovesList.map((assignment) => {
                        const job = assignment.jobs;
                        if (!job) return null;
                        return (
                          <MoverJobCard
                            key={assignment.id}
                            job={job}
                            statusLabel={assignment.tracking_status === "paid_out" ? "Paid" : "Completed"}
                            statusTone="completed"
                            dimmed
                            showLocationActions={false}
                            payLabel={assignment.tracking_status === "paid_out" ? "Earnings" : "Estimated Earnings"}
                            hourlyPay={job.mover_pay_per_hour || 20}
                            onOpenMaps={openMaps}
                            onCopyAddress={copyAddress}
                            formatDateTime={formatDateTime}
                            extra={
                              (assignment.started_at && assignment.completed_at) || assignment.tracking_status === "paid_out" ? (
                                <>
                                  {assignment.started_at && assignment.completed_at && (
                                    <div className={styles.loggedDuration}>Logged time: {getCompletedDuration(assignment.started_at, assignment.completed_at)}</div>
                                  )}
                                  {assignment.tracking_status === "paid_out" && (
                                    <div className={styles.loggedDuration}>
                                      {assignment.payout_cents != null ? `Paid $${(assignment.payout_cents / 100).toFixed(2)}` : "Paid"}
                                      {assignment.payout_method === "stripe" ? " to your bank through Stripe" : ""}
                                      {assignment.paid_out_at ? ` on ${new Date(assignment.paid_out_at).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" })}` : ""}
                                    </div>
                                  )}
                                </>
                              ) : null
                            }
                          />
                        );
                      })
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        )}

        {tab === "profile" && (
          <div className={styles.profileWrap}>
            <div className={styles.profileHeader}>
              <div className={styles.profileAvatar}>{moverInitials}</div>
              <div className={styles.profileHeaderInfo}>
                <h2 className={styles.profileName}>{(firstName || lastName) ? `${firstName} ${lastName}`.trim() : "Your Profile"}</h2>
                <span className={styles.profileRoleLabel}>MoveUrBull Mover</span>
                {school && <span className={styles.profileUniversity}>{school}</span>}
                <span className={`${styles.profileAvailabilityPill} ${availableToday ? styles.profileAvailabilityPillOn : styles.profileAvailabilityPillOff}`}>
                  <span className={styles.profileAvailabilityDot} />
                  {availableToday ? "Available Today" : "Not Available Today"}
                </span>
              </div>
            </div>

            <div className={styles.profileFormCard}>
              <div className={styles.profileSection}>
                <h3 className={styles.profileSectionTitle}>Personal Information</h3>
                <div className={styles.profileFieldGrid}>
                  <div className={styles.profileField}>
                    <label className={styles.profileFieldLabel} htmlFor="mover-first-name">First Name</label>
                    <input
                      id="mover-first-name"
                      className={`${styles.profileInput} ${profileErrors.firstName ? styles.profileInputError : ""}`}
                      value={firstName}
                      onChange={(e) => { setFirstName(e.target.value); clearProfileError("firstName"); }}
                    />
                    {profileErrors.firstName && <span className={styles.profileFieldError}>{profileErrors.firstName}</span>}
                  </div>
                  <div className={styles.profileField}>
                    <label className={styles.profileFieldLabel} htmlFor="mover-last-name">Last Name</label>
                    <input
                      id="mover-last-name"
                      className={`${styles.profileInput} ${profileErrors.lastName ? styles.profileInputError : ""}`}
                      value={lastName}
                      onChange={(e) => { setLastName(e.target.value); clearProfileError("lastName"); }}
                    />
                    {profileErrors.lastName && <span className={styles.profileFieldError}>{profileErrors.lastName}</span>}
                  </div>
                  <div className={styles.profileField}>
                    <label className={styles.profileFieldLabel} htmlFor="mover-phone">Phone Number</label>
                    <input
                      id="mover-phone"
                      className={`${styles.profileInput} ${profileErrors.phone ? styles.profileInputError : ""}`}
                      value={phone}
                      onChange={handlePhoneChange}
                      maxLength={14}
                    />
                    {profileErrors.phone && <span className={styles.profileFieldError}>{profileErrors.phone}</span>}
                  </div>
                  <div className={styles.profileField}>
                    <label className={styles.profileFieldLabel} htmlFor="mover-zip">ZIP Code</label>
                    <input
                      id="mover-zip"
                      className={`${styles.profileInput} ${profileErrors.zipCode ? styles.profileInputError : ""}`}
                      value={zipCode}
                      onChange={(e) => { setZipCode(e.target.value); clearProfileError("zipCode"); }}
                    />
                    {profileErrors.zipCode && <span className={styles.profileFieldError}>{profileErrors.zipCode}</span>}
                  </div>
                </div>

                <div className={styles.availabilityRow}>
                  <div>
                    <span className={styles.availabilityRowLabel}>Available for moves today</span>
                    <span className={styles.availabilityRowHint}>Turn this off if you don&apos;t want new same-day move requests.</span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={availableToday}
                    aria-label="Available for moves today"
                    className={`${styles.availabilitySwitch} ${availableToday ? styles.availabilitySwitchOn : ""}`}
                    onClick={() => setAvailableToday((v) => !v)}
                  >
                    <span className={styles.availabilitySwitchThumb} />
                  </button>
                </div>
              </div>

              <div className={styles.profileSection}>
                <h3 className={styles.profileSectionTitle}>Academic Profile</h3>
                <div className={styles.profileField}>
                  <label className={styles.profileFieldLabel} htmlFor="mover-school">College / University</label>
                  <input
                    id="mover-school"
                    placeholder="e.g. University of South Florida"
                    className={styles.profileInput}
                    value={school}
                    onChange={(e) => setSchool(e.target.value)}
                  />
                </div>
                <div className={styles.profileFieldGridAcademic}>
                  <div className={styles.profileField}>
                    <label className={styles.profileFieldLabel} htmlFor="mover-major">Major / Area of Study</label>
                    <input
                      id="mover-major"
                      placeholder="e.g. Business Administration"
                      className={styles.profileInput}
                      value={major}
                      onChange={(e) => setMajor(e.target.value)}
                    />
                  </div>
                  <div className={styles.profileField}>
                    <label className={styles.profileFieldLabel} htmlFor="mover-grad-year">Graduation Year</label>
                    <input
                      id="mover-grad-year"
                      placeholder="e.g. 2026"
                      className={styles.profileInput}
                      value={graduationYear}
                      onChange={(e) => setGraduationYear(e.target.value)}
                    />
                  </div>
                </div>
              </div>

              <div className={styles.profileSection}>
                <h3 className={styles.profileSectionTitle}>Payouts</h3>
                <div className={styles.availabilityRow}>
                  <div>
                    <span className={styles.availabilityRowLabel}>{stripeReady ? "Bank account connected through Stripe" : "Bank account not connected yet"}</span>
                    <span className={styles.availabilityRowHint}>
                      {stripeReady
                        ? "MoveUrBull pays you through Stripe after each completed move. See your payouts or change your bank details in Stripe."
                        : "Connect a bank account through Stripe so MoveUrBull can pay you."}
                    </span>
                  </div>
                  <button type="button" className={styles.profileSaveButton} style={{ whiteSpace: "nowrap" }} onClick={stripeReady ? openStripeDashboard : startStripe}>
                    {stripeReady ? "View payouts" : "Connect bank"}
                  </button>
                </div>
              </div>

              <div className={styles.profileSaveRow}>
                {isProfileDirty && <span className={styles.profileUnsavedNote}>You have unsaved changes</span>}
                <button
                  className={styles.profileSaveButton}
                  disabled={savingProfile || !isProfileDirty}
                  onClick={saveProfile}
                >
                  {savingProfile ? "Saving…" : "Save Changes"}
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* CONTRACT MODAL OVERLAY */}
      {showContractModal && (
        <div className={styles.modalOverlay}>
          <div className={styles.modalContent}>
            <div className={styles.modalHeader}>
              <h2 style={{ color: "#12261d", margin: 0 }}>Independent Contractor Agreement</h2>
              <button onClick={() => setShowContractModal(false)} className={styles.closeBtn}>X</button>
            </div>

            <div
              onScroll={(e) => {
                const el = e.target;
                if (el.scrollTop + el.clientHeight >= el.scrollHeight - 10) setScrolledToBottom(true);
              }}
              className={styles.contractBody}
            >
              <p style={{ fontWeight: "700", marginTop: 0 }}>MOVEURBULL INDEPENDENT CONTRACTOR AGREEMENT</p>
              <p><strong>Last Updated:</strong> April 2026</p>
              <p>This Independent Contractor Agreement (“Agreement”) is entered into between Moveurbull LLC (“Company”) and the individual accepting this agreement (“Contractor”).</p>
              <p><strong>1. Independent Contractor Relationship</strong><br />Contractor agrees that they are an independent contractor and not an employee of Moveurbull LLC. Contractor is free to accept or reject any moving jobs.</p>
              <p><strong>2. Services</strong><br />Contractor may accept moving, labor, or related service jobs through the Moveurbull platform.</p>
              <p><strong>3. Payment</strong><br />Contractor will be paid per job based on the agreed hourly rate displayed in the platform.</p>
              <p><strong>4. Taxes</strong><br />Contractor acknowledges they are solely responsible for all federal, state, and local taxes.</p>
              <p><strong>5. Equipment & Expenses</strong><br />Contractor is responsible for providing their own transportation, phone, and any minor equipment needed.</p>
              <p><strong>6. Liability</strong><br />Contractor is solely responsible for any damage to property or injury to persons occurring during a job.</p>
              <p><strong>7. Conduct</strong><br />Contractor agrees to act professionally, arrive on time, and communicate effectively with clients.</p>
              <p><strong>8. No Guarantee of Work</strong><br />Moveurbull LLC does not guarantee any minimum amount of work or revenue.</p>
              <p><strong>9. Termination</strong><br />This Agreement may be terminated by either party at any time with written notice.</p>
              <p><strong>10. Agreement Acceptance</strong><br />By accepting this Agreement, Contractor acknowledges understanding and agreeing to all terms herein.</p>
              <p><strong>Contractor Name:</strong> {firstName} {lastName}</p>
              <p><strong>Date:</strong> {new Date().toLocaleDateString()}</p>
              <p><strong>By clicking “I Agree”, you accept this Agreement electronically.</strong></p>
            </div>
            <p style={{ fontSize: 12, opacity: 0.7, marginBottom: 10, color: "#333" }}>Please scroll to the bottom to enable acceptance.</p>
            <button
              className={styles.button}
              style={{ opacity: scrolledToBottom ? 1 : 0.5, cursor: scrolledToBottom ? "pointer" : "not-allowed" }}
              disabled={!scrolledToBottom}
              onClick={async () => {
                const { data: userData } = await supabase.auth.getUser();
                await supabase.from("movers").update({ contract_accepted: true, contract_accepted_at: new Date() }).eq("user_id", userData.user.id);
                setContractAccepted(true);
                setShowContractModal(false);
              }}
            >
              I Agree & Continue
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
