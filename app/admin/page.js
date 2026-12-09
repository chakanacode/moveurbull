"use client";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import { Toaster, toast } from "react-hot-toast";
import styles from "./admin.module.css";
import MoverApplicationsTab, { getApplicationBuckets } from "@/components/admin/MoverApplicationsTab";
import OperatorGate from "@/components/admin/OperatorGate";
import JobPhotos from "@/components/admin/JobPhotos";
import {
  DollarIcon,
  CheckCircleIcon,
  AlertIcon,
  SearchIcon,
  UsersIcon,
  BriefcaseIcon,
} from "@/components/MoverIcons";

// --- HELPER FUNCTIONS ---
const buildMoverMap = (moversArray) => {
  const map = {};
  moversArray.forEach((m) => {
    const fullName = [m.first_name, m.last_name].filter(Boolean).join(" ").trim() || m.name || "Unknown Mover";
    map[m.user_id] = { ...m, fullName };
  });
  return map;
};

const formatDate = (dateStr) => {
  if (!dateStr) return "TBD";
  try {
    const [year, month, day] = dateStr.split('-');
    return new Date(year, month - 1, day).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' });
  } catch (e) { return dateStr; }
};

const formatTime = (timeStr) => {
  if (!timeStr) return "TBD";
  try {
    // Check if it's an ISO timestamp or just a time string
    if (timeStr.includes('T')) {
      return new Date(timeStr).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
    }
    const [hour, minute] = timeStr.split(':');
    const d = new Date();
    d.setHours(hour, minute);
    return d.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  } catch (e) { return timeStr; }
};

// /admin is operator-only: OperatorGate shows a sign-in screen until a
// staff account is signed in (and the database itself only returns data to
// staff — see supabase/migrations/20261120_phase0_security.sql).
export default function AdminPage() {
  return (
    <OperatorGate>
      <AdminDashboard />
    </OperatorGate>
  );
}

function AdminDashboard() {
  const [jobs, setJobs] = useState([]);
  const [movers, setMovers] = useState([]);
  const [assignments, setAssignments] = useState({});
  const [jobRequests, setJobRequests] = useState([]);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Tab State
  const [activeTab, setActiveTab] = useState('hud'); // 'hud' | 'active' | 'completed' | 'applications'

  // Modal States
  const [editingJob, setEditingJob] = useState(null);
  const [assigningJob, setAssigningJob] = useState(null);
  const [viewingJob, setViewingJob] = useState(null);
  const [savingJob, setSavingJob] = useState(false);

  // Tracks the single mutating action currently in flight (e.g.
  // `approve-123`, `payout-45`) so its button can disable itself and two
  // clicks can't both fire the same Supabase write.
  const [pendingActionKey, setPendingActionKey] = useState(null);

  // { mode, availableCents, pendingCents } from /api/admin/stripe-balance.
  const [stripeBalance, setStripeBalance] = useState(null);

  // Search / filter / sort — all client-side, consistent with this page's
  // existing architecture (full tables already fetched in full via
  // select("*") and kept in sync over realtime, not paginated server-side).
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("all");
  const [moverFilter, setMoverFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date");
  const [sortDir, setSortDir] = useState("desc");

  useEffect(() => {
    fetchJobs();
    fetchMovers();
    fetchAssignments();
    fetchJobRequests();
    fetchStripeBalance();

    const timer = setInterval(() => setCurrentTime(new Date()), 60000);

    const jobsSub = supabase.channel('jobs-channel').on('postgres_changes', { event: '*', schema: 'public', table: 'jobs' }, fetchJobs).subscribe();
    const moversSub = supabase.channel('movers-channel').on('postgres_changes', { event: '*', schema: 'public', table: 'movers' }, fetchMovers).subscribe();
    const assignmentsSub = supabase.channel('assignments-channel').on('postgres_changes', { event: '*', schema: 'public', table: 'job_assignments' }, fetchAssignments).subscribe();
    const requestsSub = supabase.channel('requests-channel').on('postgres_changes', { event: '*', schema: 'public', table: 'job_requests' }, fetchJobRequests).subscribe();

    return () => {
      clearInterval(timer);
      supabase.removeChannel(jobsSub);
      supabase.removeChannel(moversSub);
      supabase.removeChannel(assignmentsSub);
      supabase.removeChannel(requestsSub);
    };
  }, []);

  const fetchJobs = async () => {
    const { data } = await supabase.from("jobs").select("*").order('date', { ascending: true });
    setJobs(data || []);
  };

  const fetchMovers = async () => {
    const { data } = await supabase.from("movers").select("*");
    setMovers(data || []);
  };

  const fetchAssignments = async () => {
    const { data } = await supabase.from("job_assignments").select("*");
    const map = {};
    data?.forEach((a) => {
      if (!map[a.job_id]) map[a.job_id] = [];
      map[a.job_id].push(a);
    });
    setAssignments(map);
  };

  const fetchJobRequests = async () => {
    const { data } = await supabase.from("job_requests").select("*");
    setJobRequests(data || []);
  };

  // Fire-and-forget call to one of the /api/notify/* routes (which hold the
  // actual Resend send server-side, since RESEND_API_KEY can't live in this
  // client component). Never blocks or rolls back the action that triggered
  // it — the Supabase write it follows has already succeeded by the time
  // this runs, so a failed email is a warning, not an error.
  const notifyServer = async (endpoint, payload, failureMessage) => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionData?.session?.access_token || ""}` },
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(`${res.status}`);
    } catch (err) {
      console.error(`Notification failed (${endpoint}):`, err);
      toast.error(failureMessage);
    }
  };

  // --- ACTIONS ---
  const handleSaveJob = async (e) => {
    e.preventDefault();
    if (!editingJob.address || (!editingJob.first_name && !editingJob.last_name)) {
      return toast.error("Missing required fields");
    }
    if (savingJob) return;
    setSavingJob(true);

    const payload = {
      first_name: editingJob.first_name,
      last_name: editingJob.last_name,
      phone: editingJob.phone,
      email: editingJob.email,
      address: editingJob.address,
      second_address: editingJob.second_address,
      date: editingJob.date,
      time: editingJob.time,
      hours: editingJob.hours,
      movers_needed: editingJob.movers_needed,
      customer_price_per_hour: editingJob.customer_price_per_hour,
      quoted_price: editingJob.quoted_price || null,
      notes: editingJob.notes
    };

    const { error } = await supabase.from("jobs").update(payload).eq("id", editingJob.id);
    if (error) {
      toast.error("Failed to update move.");
    } else {
      toast.success("Job details updated!");
      setEditingJob(null);
      fetchJobs();
    }
    setSavingJob(false);
  };

  const approveJob = async (jobId) => {
    const key = `approve-${jobId}`;
    if (pendingActionKey) return;
    setPendingActionKey(key);
    const { error } = await supabase.from("jobs").update({ status: 'approved' }).eq("id", jobId);
    if (error) {
      toast.error("Failed to approve job.");
    } else {
      toast.success("Request approved!");
      fetchJobs();
      notifyServer("/api/notify/job-approved", { jobId }, "Couldn't send the client an approval email, but the job is approved.");
    }
    setPendingActionKey(null);
  };

  const denyJob = async (jobId) => {
    if (pendingActionKey) return;
    if (!window.confirm("Are you sure you want to deny and cancel this request?")) return;
    const key = `deny-${jobId}`;
    setPendingActionKey(key);
    const { error } = await supabase.from("jobs").update({ status: 'cancelled' }).eq("id", jobId);
    if (error) toast.error("Failed to deny job.");
    else { toast.success("Request denied & cancelled."); fetchJobs(); }
    setPendingActionKey(null);
  };

  const markJobComplete = async (jobId) => {
    if (pendingActionKey) return;
    if (!window.confirm("Are you sure you want to force-complete this move?")) return;
    const key = `complete-${jobId}`;
    setPendingActionKey(key);
    const { error } = await supabase.from("jobs").update({ status: 'completed', completed_at: new Date().toISOString() }).eq("id", jobId);
    if (error) toast.error("Failed to complete job.");
    else { toast.success("Move marked as completed!"); fetchJobs(); }
    setPendingActionKey(null);
  };

  const acceptMoverRequest = async (requestId, jobId, moverId) => {
    const key = `accept-${requestId}`;
    if (pendingActionKey) return;
    setPendingActionKey(key);
    await supabase.from("job_requests").update({ status: 'approved' }).eq('id', requestId);
    const { error } = await supabase.from("job_assignments").insert({ job_id: jobId, mover_id: moverId, tracking_status: 'assigned' });

    if (error) {
      toast.error("Failed to assign mover");
    } else {
      toast.success("Mover request accepted!");
      fetchAssignments();
      fetchJobRequests();
      notifyServer("/api/notify/mover-accepted", { jobId, moverId }, "Couldn't send the mover a confirmation email, but they're assigned.");
    }
    setPendingActionKey(null);
  };

  const denyMoverRequest = async (requestId) => {
    const key = `denyreq-${requestId}`;
    if (pendingActionKey) return;
    setPendingActionKey(key);
    const { error } = await supabase.from("job_requests").update({ status: 'rejected' }).eq('id', requestId);
    if (error) toast.error("Failed to deny request");
    else toast.success("Mover request denied");
    fetchJobRequests();
    setPendingActionKey(null);
  };

  const toggleAssignment = async (jobId, moverId, isAssigned) => {
    const key = `toggle-${jobId}-${moverId}`;
    if (pendingActionKey) return;
    setPendingActionKey(key);
    if (isAssigned) {
      const { error } = await supabase.from("job_assignments").delete().match({ job_id: jobId, mover_id: moverId });
      if (error) toast.error("Failed to remove mover"); else toast.success("Mover removed");
    } else {
      const { error } = await supabase.from("job_assignments").insert({ job_id: jobId, mover_id: moverId, tracking_status: 'assigned' });
      if (error) toast.error("Failed to assign mover"); else toast.success("Mover assigned!");
    }
    fetchAssignments();
    setPendingActionKey(null);
  };

  const markPaymentReceived = async (jobId) => {
    if (pendingActionKey) return;
    if (!window.confirm("Mark this job's customer payment as received in MoveUrBull's records? This does not process any payment.")) return;
    const key = `payment-${jobId}`;
    setPendingActionKey(key);
    const { error } = await supabase.from("jobs").update({ status: 'paid' }).eq("id", jobId);
    if (error) toast.error("Failed to mark payment received.");
    else { toast.success("Payment marked as received!"); fetchJobs(); }
    setPendingActionKey(null);
  };

  const markMoverPaidOut = async (assignment, moverName, payoutAmount) => {
    if (pendingActionKey) return;
    if (!window.confirm(`Mark $${payoutAmount.toFixed(2)} as paid out to ${moverName}? This only updates MoveUrBull's internal records — it does not send any money.`)) return;
    const key = `payout-${assignment.id}`;
    setPendingActionKey(key);
    const { error } = await supabase.from("job_assignments").update({
      tracking_status: 'paid_out',
      payout_method: 'manual',
      payout_cents: Math.round(payoutAmount * 100),
      paid_out_at: new Date().toISOString(),
    }).eq("id", assignment.id);
    if (error) toast.error("Failed to mark mover paid out.");
    else { toast.success(`Marked ${moverName} as paid.`); fetchAssignments(); }
    setPendingActionKey(null);
  };

  // MoveUrBull's Stripe balance (what's available to pay movers with).
  const fetchStripeBalance = async () => {
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const res = await fetch("/api/admin/stripe-balance", { headers: { Authorization: `Bearer ${sessionData?.session?.access_token || ""}` } });
      if (!res.ok) throw new Error(`${res.status}`);
      setStripeBalance(await res.json());
    } catch (err) {
      console.error("Stripe balance unavailable:", err);
      setStripeBalance({ error: true });
    }
  };

  // Sends a mover's pay for one job through Stripe (/api/admin/payout). The
  // server works out the amount from the job and refuses to pay twice; the
  // amount shown here is just for the confirm prompt.
  const payMoverViaStripe = async (assignment, moverName, payoutAmount) => {
    if (pendingActionKey) return;
    if (!window.confirm(`Send $${payoutAmount.toFixed(2)} to ${moverName} through Stripe?\n\nThis moves real money from MoveUrBull's Stripe balance to ${moverName}'s Stripe account. Stripe then deposits it in their bank (usually about 2 business days).`)) return;
    const key = `stripepay-${assignment.id}`;
    setPendingActionKey(key);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const res = await fetch("/api/admin/payout", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionData?.session?.access_token || ""}` },
        body: JSON.stringify({ assignmentId: assignment.id }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok || !out.success) throw new Error(out.error || `Payout failed (${res.status})`);
      if (out.warning) toast(out.warning, { duration: 8000 });
      else toast.success(out.alreadyPaid ? `${moverName} was already paid in Stripe; recorded it.` : `Sent $${(out.amountCents / 100).toFixed(2)} to ${moverName}.`);
      fetchAssignments();
      fetchStripeBalance();
    } catch (err) {
      console.error("Stripe payout failed:", err);
      toast.error(err.message || "Payout failed. Nothing was sent.", { duration: 8000 });
    }
    setPendingActionKey(null);
  };

  // Permanently deletes a job (and its crew assignments, mover requests and
  // photos) through /api/admin/delete-job, so test bookings can be cleared
  // out of the revenue/profit totals.
  const deleteJob = async (job) => {
    if (pendingActionKey) return;
    const name = [job.first_name, job.last_name].filter(Boolean).join(' ') || job.customer_name || "this client";
    const rawDate = job.date || job.move_date;
    const when = rawDate ? formatDate(rawDate) : "";
    if (!window.confirm(`Permanently delete ${name}'s move${when ? ` on ${when}` : ""}?\n\nThis removes the job, its crew assignments, mover requests and photos, and it stops counting toward revenue and profit. It can't be undone.`)) return;
    const key = `delete-${job.id}`;
    setPendingActionKey(key);
    try {
      const { data: sessionData } = await supabase.auth.getSession();
      const res = await fetch("/api/admin/delete-job", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${sessionData?.session?.access_token || ""}` },
        body: JSON.stringify({ jobId: job.id }),
      });
      const out = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(out.error || `Request failed (${res.status})`);
      toast.success("Job deleted.");
      setViewingJob(null);
      setEditingJob(null);
      setAssigningJob((cur) => (cur?.id === job.id ? null : cur));
      fetchJobs();
      fetchAssignments();
      fetchJobRequests();
    } catch (err) {
      console.error("Delete job failed:", err);
      toast.error(err.message || "Failed to delete job.");
    }
    setPendingActionKey(null);
  };

  // Job status text/color for the HUD — a single linear progression that reuses the
  // existing `status`/`started_at` fields (no schema change needed): scheduled → started
  // → complete (job_ended/completed/move_complete) → paid (status: 'paid', set by
  // markPaymentReceived above).
  const getJobHudStatus = (job) => {
    if (job.status === 'paid') return { text: 'Payment Received', color: '#1e7e34', bg: '#e3f3e6' };
    if (job.status === 'cancelled') return { text: 'Cancelled', color: '#c0392b', bg: '#fbe3e0' };
    if (job.status === 'job_ended' || job.status === 'completed' || job.status === 'move_complete') return { text: 'Job Complete', color: '#12261d', bg: '#eae4d3' };
    if (job.started_at) return { text: 'Job Started', color: '#b8860b', bg: '#fdf3d9' };
    if (!job.status || job.status === 'pending') return { text: 'Pending Approval', color: '#2b5d7a', bg: '#e6eef3' };
    return { text: 'Job Scheduled', color: '#3f7ea6', bg: '#e6eef3' };
  };

  // Mover status text for the HUD — also a linear progression reusing tracking_status
  // (assigned/en_route/in_progress all read as "Assigned" here; a more granular view
  // already exists in the Assign Crew modal and dispatch table).
  const getMoverHudStatus = (trackingStatus) => {
    if (trackingStatus === 'paid_out') return { text: 'Paid Out', color: '#1e7e34', bg: '#e3f3e6' };
    if (trackingStatus === 'completed') return { text: 'Completed', color: '#12261d', bg: '#eae4d3' };
    return { text: 'Assigned', color: '#b8860b', bg: '#fdf3d9' };
  };

  // A stable category key (distinct from the display text above) driving the
  // Status filter dropdown — same underlying fields, just grouped for
  // searching instead of for display.
  const getStatusKey = (job) => {
    if (job.status === 'cancelled') return 'cancelled';
    if (job.status === 'paid') return 'paid';
    if (['job_ended', 'completed', 'move_complete'].includes(job.status)) return 'completed';
    if (job.started_at) return 'in_progress';
    if (job.status === 'approved' || job.status === 'active') return 'scheduled';
    return 'pending';
  };

  // Crew staffing, purely derived from movers_needed vs. the real assignment
  // count already tracked in `assignments` — never "full" just because at
  // least one mover is on it.
  const getCrewStatus = (job, jobAssignments) => {
    const needed = job.movers_needed || 2;
    const assignedCount = jobAssignments.length;
    const label = `${assignedCount} of ${needed} assigned`;
    if (assignedCount === 0) return { label, tone: 'danger', full: false };
    if (assignedCount < needed) return { label, tone: 'warning', full: false };
    return { label, tone: 'success', full: true };
  };

  const computeJobFinancials = (job, jobAssignments) => {
    const rate = job.customer_price_per_hour || 55;
    const hrs = job.actual_hours || job.hours || 0;
    const mvrs = job.movers_needed || 2;
    const revenue = job.quoted_price ? parseFloat(job.quoted_price) : rate * hrs * mvrs;
    const moverRate = job.mover_pay_per_hour || 20;
    const paidMoverCount = jobAssignments.length > 0 ? jobAssignments.length : mvrs;
    const moverPayout = moverRate * hrs * paidMoverCount;
    const profit = revenue - moverPayout;
    return { revenue, moverPayout, profit };
  };

  const getElapsedTime = (startedAt, completedAt = null) => {
    if (!startedAt) return "—";
    const start = new Date(startedAt);
    const end = completedAt ? new Date(completedAt) : currentTime;
    const diffMs = end - start;
    const diffHrs = Math.floor(diffMs / 3600000);
    const diffMins = Math.floor((diffMs % 3600000) / 60000);
    return `${diffHrs}h ${diffMins}m`;
  };

  const generateMapLink = (origin, destination) => {
    if (origin && destination) {
      return `https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(origin)}&destination=${encodeURIComponent(destination)}`;
    } else if (origin) {
      return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(origin)}`;
    }
    return "#";
  };

  // Filter Jobs for Tabs — unchanged categorization logic from before.
  const activeJobs = jobs.filter(job => !['cancelled', 'completed', 'move_complete', 'paid'].includes(job.status));
  const completedJobs = jobs.filter(job => job.status === 'completed' || job.status === 'move_complete').sort((a, b) => new Date(b.date) - new Date(a.date));

  const moverMap = buildMoverMap(movers);
  const moverOptions = movers.map(m => ({ id: m.user_id, name: moverMap[m.user_id]?.fullName || "Unknown Mover" }));

  // --- MAIN HUD: every non-cancelled job, newest first, with revenue/profit/payout and
  // both status tracks. Summary stat cards below only total up jobs that actually
  // happened (job_ended/completed/move_complete/paid) so projected/scheduled jobs don't
  // inflate "realized" totals.
  const hudJobs = jobs.filter(job => job.status !== 'cancelled').sort((a, b) => new Date(b.date || b.move_date) - new Date(a.date || a.move_date));
  const financialJobs = jobs.filter(job => ['job_ended', 'completed', 'move_complete', 'paid'].includes(job.status));
  const financialTotals = financialJobs.reduce((acc, job) => {
    const { revenue, moverPayout, profit } = computeJobFinancials(job, assignments[job.id] || []);
    acc.revenue += revenue;
    acc.moverPayout += moverPayout;
    acc.profit += profit;
    return acc;
  }, { revenue: 0, moverPayout: 0, profit: 0 });

  const openEditModal = (job) => {
    setEditingJob({
      ...job,
      first_name: job.first_name || (job.customer_name ? job.customer_name.split(' ')[0] : ''),
      last_name: job.last_name || (job.customer_name ? job.customer_name.split(' ').slice(1).join(' ') : ''),
      phone: job.phone || job.customer_phone || '',
      address: job.address || job.pickup_address || '',
      second_address: job.second_address || job.dropoff_address || '',
      date: job.date || job.move_date || '',
      time: job.time || job.move_time || '',
      customer_price_per_hour: job.customer_price_per_hour || 55,
      quoted_price: job.quoted_price || '',
    });
  };

  // --- SEARCH / FILTER / SORT (client-side, applied on top of each tab's
  // own existing base categorization above) ---
  const matchesFilters = (job) => {
    const jobAssignments = assignments[job.id] || [];
    const cName = ([job.first_name, job.last_name].filter(Boolean).join(' ') || job.customer_name || '').toLowerCase();
    const phoneVal = (job.phone || job.customer_phone || '').toLowerCase();
    const idVal = String(job.id ?? '').toLowerCase();
    const q = searchQuery.trim().toLowerCase();
    if (q && !cName.includes(q) && !phoneVal.includes(q) && !idVal.includes(q)) return false;

    if (statusFilter !== 'all' && getStatusKey(job) !== statusFilter) return false;

    const moveDate = job.date || job.move_date;
    if (dateFrom && moveDate && moveDate < dateFrom) return false;
    if (dateTo && moveDate && moveDate > dateTo) return false;

    if (paymentFilter === 'paid' && job.status !== 'paid') return false;
    if (paymentFilter === 'unpaid' && job.status === 'paid') return false;

    if (moverFilter !== 'all' && !jobAssignments.some(a => String(a.mover_id) === String(moverFilter))) return false;

    return true;
  };

  const sortJobs = (list) => {
    return [...list].sort((a, b) => {
      let av, bv;
      if (sortBy === 'revenue') { av = computeJobFinancials(a, assignments[a.id] || []).revenue; bv = computeJobFinancials(b, assignments[b.id] || []).revenue; }
      else if (sortBy === 'profit') { av = computeJobFinancials(a, assignments[a.id] || []).profit; bv = computeJobFinancials(b, assignments[b.id] || []).profit; }
      else if (sortBy === 'payout') { av = computeJobFinancials(a, assignments[a.id] || []).moverPayout; bv = computeJobFinancials(b, assignments[b.id] || []).moverPayout; }
      else { av = new Date(a.date || a.move_date || 0).getTime(); bv = new Date(b.date || b.move_date || 0).getTime(); }
      return sortDir === 'asc' ? av - bv : bv - av;
    });
  };

  const clearFilters = () => {
    setSearchQuery("");
    setStatusFilter("all");
    setDateFrom("");
    setDateTo("");
    setPaymentFilter("all");
    setMoverFilter("all");
  };

  const filtersActive = Boolean(searchQuery || statusFilter !== 'all' || dateFrom || dateTo || paymentFilter !== 'all' || moverFilter !== 'all');

  const filteredHud = sortJobs(hudJobs.filter(matchesFilters));
  const filteredActive = sortJobs(activeJobs.filter(matchesFilters));
  const filteredCompleted = sortJobs(completedJobs.filter(matchesFilters));

  // --- NEEDS ATTENTION (Main HUD only) ---
  const understaffedJobs = activeJobs.filter(job => {
    const jobAssignments = assignments[job.id] || [];
    const needed = job.movers_needed || 2;
    return (job.status === 'approved' || job.status === 'active' || job.started_at) && jobAssignments.length < needed;
  });
  const pendingApprovalJobs = jobs.filter(job => !job.status || job.status === 'pending');
  const unpaidMoverPayoutAssignments = [];
  Object.entries(assignments).forEach(([jobId, list]) => {
    list.forEach(a => {
      if (a.tracking_status === 'completed') {
        unpaidMoverPayoutAssignments.push({ assignment: a, job: jobs.find(j => String(j.id) === String(jobId)) });
      }
    });
  });
  const unpaidClientPaymentJobs = completedJobs.filter(job => job.status !== 'paid');

  const toneIconClass = (tone) => tone === 'danger' ? styles.attentionIconDanger : tone === 'warning' ? styles.attentionIconWarning : styles.attentionIconInfo;

  const attentionItems = [
    ...understaffedJobs.map(job => {
      const jobAssignments = assignments[job.id] || [];
      const needed = job.movers_needed || 2;
      const cName = [job.first_name, job.last_name].filter(Boolean).join(' ') || job.customer_name || "Unknown Client";
      return {
        tone: jobAssignments.length === 0 ? 'danger' : 'warning',
        text: `${cName} needs movers — ${jobAssignments.length} of ${needed} assigned`,
        meta: formatDate(job.date || job.move_date),
        onClick: () => setViewingJob(job),
      };
    }),
    ...pendingApprovalJobs.map(job => {
      const cName = [job.first_name, job.last_name].filter(Boolean).join(' ') || job.customer_name || "Unknown Client";
      return {
        tone: 'info',
        text: `${cName}'s request is awaiting approval`,
        meta: formatDate(job.date || job.move_date),
        onClick: () => setViewingJob(job),
      };
    }),
    ...unpaidMoverPayoutAssignments.filter(({ job }) => job).map(({ assignment, job }) => {
      const m = moverMap[assignment.mover_id];
      return {
        tone: 'warning',
        text: `${m?.fullName || "A mover"} is awaiting payout for a completed job`,
        meta: formatDate(job.date || job.move_date),
        onClick: () => setViewingJob(job),
      };
    }),
    ...unpaidClientPaymentJobs.map(job => {
      const cName = [job.first_name, job.last_name].filter(Boolean).join(' ') || job.customer_name || "Unknown Client";
      return {
        tone: 'warning',
        text: `${cName}'s payment hasn't been marked received`,
        meta: formatDate(job.date || job.move_date),
        onClick: () => setViewingJob(job),
      };
    }),
  ];

  // --- SHARED JOB ROW (used by all three tabs' tables) ---
  const renderJobRow = (job) => {
    const jobAssignments = assignments[job.id] || [];
    const pendingReqsForJob = jobRequests.filter(r => r.job_id === job.id && r.status === 'pending');
    const cName = [job.first_name, job.last_name].filter(Boolean).join(' ') || job.customer_name || "Unknown Client";
    const moveDate = job.date || job.move_date;
    const { revenue, moverPayout, profit } = computeJobFinancials(job, jobAssignments);
    const hudStatus = getJobHudStatus(job);
    const crew = getCrewStatus(job, jobAssignments);

    const isPendingJob = !job.status || job.status === 'pending';
    const isPaidJob = job.status === 'paid';
    const isCompleteForPayment = ['job_ended', 'completed', 'move_complete'].includes(job.status);
    const isActiveUnfinished = !isPendingJob && !isCompleteForPayment && !isPaidJob && job.status !== 'cancelled';

    return (
      <tr
        key={job.id}
        className={`${styles.tr} ${styles.trClickable}`}
        tabIndex={0}
        role="button"
        aria-label={`View details for ${cName}`}
        onClick={(e) => { if (e.target.closest('button') || e.target.closest('a')) return; setViewingJob(job); }}
        onKeyDown={(e) => { if (e.key === 'Enter') setViewingJob(job); }}
      >
        <td className={styles.td} data-label="Job & Client">
          <span className={styles.clientName}>{cName}</span>
          <span className={styles.clientMeta}>{formatDate(moveDate)}</span>
          <span className={styles.jobId}>Job #{job.id}</span>
        </td>
        <td className={`${styles.td} ${styles.moneyCell}`} data-label="Revenue">${revenue.toFixed(2)}</td>
        <td className={`${styles.td} ${styles.moneyCell}`} data-label="Profit">
          <span className={profit >= 0 ? styles.textGreen : styles.textRed}>${profit.toFixed(2)}</span>
        </td>
        <td className={`${styles.td} ${styles.moneyCell}`} data-label="Mover Payout">
          <span className={styles.textGold}>${moverPayout.toFixed(2)}</span>
        </td>
        <td className={styles.td} data-label="Assigned Crew">
          <div className={`${styles.crewSummaryRow} ${crew.full ? styles.textGreen : crew.tone === 'danger' ? styles.textRed : styles.textGold}`}>
            {crew.full ? <CheckCircleIcon width={14} height={14} /> : <AlertIcon width={14} height={14} />}
            {crew.label}
          </div>
          {jobAssignments.length === 0 && pendingReqsForJob.length === 0 ? (
            <span style={{ fontSize: 12, color: '#777' }}>No movers yet.</span>
          ) : (
            <div className={styles.crewList}>
              {pendingReqsForJob.map(r => (
                <div key={r.id} className={styles.crewRow}>
                  <span className={styles.crewName}>{moverMap[r.mover_id]?.fullName || "Unknown"}</span>
                  <span className={`${styles.badge} ${styles.badgeInfo}`}>Requested</span>
                </div>
              ))}
              {jobAssignments.map(a => {
                const moverStatus = getMoverHudStatus(a.tracking_status);
                return (
                  <div key={a.id} className={styles.crewRow}>
                    <span className={styles.crewName}>{moverMap[a.mover_id]?.fullName || "Unknown"}</span>
                    <span className={styles.badge} style={{ color: moverStatus.color, background: moverStatus.bg }}>{moverStatus.text}</span>
                  </div>
                );
              })}
            </div>
          )}
        </td>
        <td className={styles.td} data-label="Job Status">
          <span className={styles.badge} style={{ color: hudStatus.color, background: hudStatus.bg }}>{hudStatus.text}</span>
        </td>
        <td className={styles.td} data-label="Actions">
          <div className={styles.actionsCell}>
            {isPendingJob && (
              <>
                <button className={`${styles.btn} ${styles.btnSuccess}`} disabled={pendingActionKey === `approve-${job.id}`} onClick={() => approveJob(job.id)}>
                  {pendingActionKey === `approve-${job.id}` ? "…" : "Approve"}
                </button>
                <button className={`${styles.btn} ${styles.btnDanger}`} disabled={pendingActionKey === `deny-${job.id}`} onClick={() => denyJob(job.id)}>
                  {pendingActionKey === `deny-${job.id}` ? "…" : "Deny"}
                </button>
              </>
            )}
            {isActiveUnfinished && (
              <>
                <button className={`${styles.btn} ${styles.btnDark}`} onClick={() => setAssigningJob(job)}>
                  Assign Crew
                  {pendingReqsForJob.length > 0 && <span className={styles.pendingDot}>{pendingReqsForJob.length}</span>}
                </button>
                <button className={`${styles.btn} ${styles.btnSuccess}`} disabled={pendingActionKey === `complete-${job.id}`} onClick={() => markJobComplete(job.id)}>
                  {pendingActionKey === `complete-${job.id}` ? "…" : "Complete Job"}
                </button>
              </>
            )}
            {isCompleteForPayment && (
              <button className={`${styles.btn} ${styles.btnSuccess}`} disabled={pendingActionKey === `payment-${job.id}`} onClick={() => markPaymentReceived(job.id)}>
                {pendingActionKey === `payment-${job.id}` ? "…" : "Mark Payment Received"}
              </button>
            )}
            <button className={`${styles.btn} ${styles.btnOutline}`} onClick={() => setViewingJob(job)}>View Details</button>
            <button className={`${styles.btn} ${styles.btnNeutral}`} onClick={() => openEditModal(job)}>Edit Job</button>
          </div>
        </td>
      </tr>
    );
  };

  const renderTable = (list, emptyMessage) => (
    <div className={styles.tableContainer}>
      <div className={styles.tableScroll}>
        <table className={styles.table}>
          <thead>
            <tr className={styles.theadRow}>
              <th className={styles.th} style={{ width: '20%' }}>Job &amp; Client</th>
              <th className={styles.th} style={{ width: '10%' }}>Revenue</th>
              <th className={styles.th} style={{ width: '10%' }}>Profit</th>
              <th className={styles.th} style={{ width: '12%' }}>Mover Payout</th>
              <th className={styles.th} style={{ width: '20%' }}>Assigned Crew</th>
              <th className={styles.th} style={{ width: '13%' }}>Job Status</th>
              <th className={styles.th} style={{ width: '15%' }}>Actions</th>
            </tr>
          </thead>
          <tbody>
            {list.length === 0 ? (
              <tr className={styles.emptyRow}><td colSpan={7}>{emptyMessage}</td></tr>
            ) : list.map(renderJobRow)}
          </tbody>
        </table>
      </div>
    </div>
  );

  const renderToolbar = () => (
    <div className={styles.toolbar}>
      <div className={`${styles.toolbarField} ${styles.searchField}`}>
        <label className={styles.toolbarLabel} htmlFor="admin-search">Search</label>
        <div style={{ position: 'relative' }}>
          <SearchIcon className={styles.searchIcon} width={14} height={14} />
          <input id="admin-search" className={styles.searchInput} placeholder="Client name, phone, or job ID" value={searchQuery} onChange={(e) => setSearchQuery(e.target.value)} />
        </div>
      </div>

      <div className={styles.toolbarField}>
        <label className={styles.toolbarLabel} htmlFor="admin-status">Status</label>
        <select id="admin-status" className={styles.toolbarSelect} value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="all">All Statuses</option>
          <option value="pending">Pending Approval</option>
          <option value="scheduled">Scheduled</option>
          <option value="in_progress">In Progress</option>
          <option value="completed">Completed</option>
          <option value="paid">Paid</option>
        </select>
      </div>

      <div className={styles.toolbarField}>
        <label className={styles.toolbarLabel}>Date Range</label>
        <div className={styles.dateRangeGroup}>
          <input type="date" className={styles.toolbarDate} value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} aria-label="From date" />
          <span className={styles.dateRangeSep}>–</span>
          <input type="date" className={styles.toolbarDate} value={dateTo} onChange={(e) => setDateTo(e.target.value)} aria-label="To date" />
        </div>
      </div>

      <div className={styles.toolbarField}>
        <label className={styles.toolbarLabel} htmlFor="admin-payment">Payment</label>
        <select id="admin-payment" className={styles.toolbarSelect} value={paymentFilter} onChange={(e) => setPaymentFilter(e.target.value)}>
          <option value="all">All</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
        </select>
      </div>

      <div className={styles.toolbarField}>
        <label className={styles.toolbarLabel} htmlFor="admin-mover">Mover</label>
        <select id="admin-mover" className={styles.toolbarSelect} value={moverFilter} onChange={(e) => setMoverFilter(e.target.value)}>
          <option value="all">All Movers</option>
          {moverOptions.map(m => <option key={m.id} value={m.id}>{m.name}</option>)}
        </select>
      </div>

      <div className={styles.toolbarField}>
        <label className={styles.toolbarLabel} htmlFor="admin-sort">Sort By</label>
        <div className={styles.sortGroup}>
          <select id="admin-sort" className={styles.toolbarSelect} value={sortBy} onChange={(e) => setSortBy(e.target.value)}>
            <option value="date">Date</option>
            <option value="revenue">Revenue</option>
            <option value="profit">Profit</option>
            <option value="payout">Payout</option>
          </select>
          <button type="button" className={styles.sortDirBtn} onClick={() => setSortDir(d => d === 'asc' ? 'desc' : 'asc')} aria-label={sortDir === 'asc' ? 'Sort ascending' : 'Sort descending'} title={sortDir === 'asc' ? 'Ascending' : 'Descending'}>
            {sortDir === 'asc' ? '↑' : '↓'}
          </button>
        </div>
      </div>

      {filtersActive && (
        <button type="button" className={styles.clearFiltersBtn} onClick={clearFilters}>Clear filters</button>
      )}
    </div>
  );

  return (
    <div className={styles.layout}>
      <Toaster position="top-right" />

      <div className={styles.content}>
        <div className={styles.pageHeader}>
          <h1 className={styles.pageHeading}>Admin Dashboard</h1>
          <p className={styles.pageSubheading}>Manage jobs, dispatch, and financials.</p>
        </div>

        <div className={styles.tabBar}>
          <button className={activeTab === 'hud' ? styles.tabActive : styles.tab} onClick={() => setActiveTab('hud')}>
            Main HUD <span className={styles.tabCount}>{hudJobs.length}</span>
          </button>
          <button className={activeTab === 'active' ? styles.tabActive : styles.tab} onClick={() => setActiveTab('active')}>
            Active Moves <span className={styles.tabCount}>{activeJobs.length}</span>
          </button>
          <button className={activeTab === 'completed' ? styles.tabActive : styles.tab} onClick={() => setActiveTab('completed')}>
            Completed Moves <span className={styles.tabCount}>{completedJobs.length}</span>
          </button>
          <button className={activeTab === 'applications' ? styles.tabActive : styles.tab} onClick={() => setActiveTab('applications')}>
            Mover Applications <span className={styles.tabCount}>{getApplicationBuckets(movers).review.length}</span>
          </button>
        </div>

        {/* MAIN HUD */}
        {activeTab === 'hud' && (
          <div>
            <div className={styles.statGrid}>
              <div className={styles.statCard}>
                <div className={`${styles.statIconWrap} ${styles.statIconGreen}`}><DollarIcon width={18} height={18} /></div>
                <div className={styles.statBody}>
                  <span className={styles.statLabel}>Total Revenue</span>
                  <strong className={styles.statValue}>${financialTotals.revenue.toFixed(2)}</strong>
                  <span className={styles.statContext}>From {financialJobs.length} completed job{financialJobs.length === 1 ? '' : 's'}</span>
                </div>
              </div>
              <div className={styles.statCard}>
                <div className={`${styles.statIconWrap} ${styles.statIconGreen}`}><CheckCircleIcon width={18} height={18} /></div>
                <div className={styles.statBody}>
                  <span className={styles.statLabel}>Total Profit</span>
                  <strong className={styles.statValue}>${financialTotals.profit.toFixed(2)}</strong>
                  <span className={styles.statContext}>Revenue minus mover payout</span>
                </div>
              </div>
              <div className={styles.statCard}>
                <div className={`${styles.statIconWrap} ${styles.statIconGold}`}><UsersIcon width={18} height={18} /></div>
                <div className={styles.statBody}>
                  <span className={styles.statLabel}>Total Payout to Movers</span>
                  <strong className={styles.statValue}>${financialTotals.moverPayout.toFixed(2)}</strong>
                  <span className={styles.statContext}>Committed payout for completed jobs</span>
                </div>
              </div>
              <div className={styles.statCard}>
                <div className={`${styles.statIconWrap} ${styles.statIconNeutral}`}><BriefcaseIcon width={18} height={18} /></div>
                <div className={styles.statBody}>
                  <span className={styles.statLabel}>Completed Jobs</span>
                  <strong className={styles.statValue}>{financialJobs.length}</strong>
                  <span className={styles.statContext}>Ended, completed, or paid</span>
                </div>
              </div>
            </div>

            <div className={styles.attentionPanel}>
              <div className={styles.attentionHeader}>
                <AlertIcon width={16} height={16} style={{ color: '#a9790f' }} />
                <h3 className={styles.attentionTitle}>Needs Attention</h3>
              </div>
              {attentionItems.length === 0 ? (
                <div className={styles.attentionEmpty}><CheckCircleIcon width={16} height={16} /> All caught up — nothing needs attention right now.</div>
              ) : (
                <div className={styles.attentionList}>
                  {attentionItems.map((item, i) => (
                    <button key={i} type="button" className={styles.attentionItem} onClick={item.onClick}>
                      <span className={`${styles.attentionIcon} ${toneIconClass(item.tone)}`}>
                        {item.tone === 'info' ? <DollarIcon width={14} height={14} /> : <AlertIcon width={14} height={14} />}
                      </span>
                      <span className={styles.attentionText}>{item.text}</span>
                      <span className={styles.attentionMeta}>{item.meta}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {renderToolbar()}
            <p className={styles.resultsSummary}>Showing {filteredHud.length} of {hudJobs.length} jobs</p>
            {renderTable(filteredHud, "No jobs found.")}
          </div>
        )}

        {/* ACTIVE MOVES */}
        {activeTab === 'active' && (
          <div>
            {renderToolbar()}
            <p className={styles.resultsSummary}>Showing {filteredActive.length} of {activeJobs.length} active moves</p>
            {renderTable(filteredActive, "No active moves found.")}
          </div>
        )}

        {/* MOVER APPLICATIONS (Become a Bull) */}
        {activeTab === 'applications' && (
          <MoverApplicationsTab movers={movers} onChanged={fetchMovers} />
        )}

        {/* COMPLETED MOVES */}
        {activeTab === 'completed' && (
          <div>
            {renderToolbar()}
            <p className={styles.resultsSummary}>Showing {filteredCompleted.length} of {completedJobs.length} completed moves</p>
            {renderTable(filteredCompleted, "No completed moves found.")}
          </div>
        )}
      </div>

      {/* --- JOB DETAILS MODAL --- */}
      {viewingJob && (() => {
        const liveJob = jobs.find(j => j.id === viewingJob.id) || viewingJob;
        const jobAssignments = assignments[liveJob.id] || [];
        const pendingReqs = jobRequests.filter(r => r.job_id === liveJob.id && r.status === 'pending');
        const { revenue, moverPayout, profit } = computeJobFinancials(liveJob, jobAssignments);
        const crew = getCrewStatus(liveJob, jobAssignments);
        const hudStatus = getJobHudStatus(liveJob);
        const cName = [liveJob.first_name, liveJob.last_name].filter(Boolean).join(' ') || liveJob.customer_name || "Unknown Client";
        const isPendingJob = !liveJob.status || liveJob.status === 'pending';
        const isPaidJob = liveJob.status === 'paid';
        const isCompleteForPayment = ['job_ended', 'completed', 'move_complete'].includes(liveJob.status);
        const isActiveUnfinished = !isPendingJob && !isCompleteForPayment && !isPaidJob && liveJob.status !== 'cancelled';
        const addressOrigin = liveJob.address || liveJob.pickup_address;
        const addressDest = liveJob.second_address || liveJob.dropoff_address;
        const perMoverPayout = (liveJob.mover_pay_per_hour || 20) * (liveJob.actual_hours || liveJob.hours || 0);

        return (
          <div className={styles.modalOverlay} onClick={() => setViewingJob(null)}>
            <div className={styles.modalContentWide} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeaderRow}>
                <div>
                  <h2 className={styles.modalTitle}>{cName}</h2>
                  <p className={styles.modalSubtitle}>Job #{liveJob.id} — {formatDate(liveJob.date || liveJob.move_date)}</p>
                </div>
                <button onClick={() => setViewingJob(null)} className={styles.closeBtn} aria-label="Close">X</button>
              </div>

              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginBottom: 6 }}>
                <span className={styles.badge} style={{ color: hudStatus.color, background: hudStatus.bg }}>{hudStatus.text}</span>
                <span className={`${styles.badge} ${crew.full ? styles.badgeSuccess : crew.tone === 'danger' ? styles.badgeDanger : styles.badgeWarning}`}>{crew.label}</span>
              </div>

              <div className={styles.modalSection}>
                <h3 className={styles.modalSectionTitle}>Client</h3>
                <div className={styles.modalGrid}>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Name</span><span className={styles.modalFieldValue}>{cName}</span></div>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Phone</span><span className={styles.modalFieldValue}>{liveJob.phone || liveJob.customer_phone || "—"}</span></div>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Email</span><span className={styles.modalFieldValue}>{liveJob.email || "—"}</span></div>
                </div>
              </div>

              <div className={styles.modalSection}>
                <h3 className={styles.modalSectionTitle}>Schedule</h3>
                <div className={styles.modalGrid}>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Date</span><span className={styles.modalFieldValue}>{formatDate(liveJob.date || liveJob.move_date)}</span></div>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Time</span><span className={styles.modalFieldValue}>{formatTime(liveJob.time || liveJob.move_time)}</span></div>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Duration</span><span className={styles.modalFieldValue}>{liveJob.actual_hours ? `${liveJob.actual_hours} hrs (actual)` : liveJob.hours ? `${liveJob.hours} hrs (estimated)` : "—"}</span></div>
                  {liveJob.started_at && <div className={styles.modalField}><span className={styles.modalFieldLabel}>Started</span><span className={styles.modalFieldValue}>{formatTime(liveJob.started_at)} ({getElapsedTime(liveJob.started_at, liveJob.completed_at)})</span></div>}
                  {liveJob.completed_at && <div className={styles.modalField}><span className={styles.modalFieldLabel}>Completed</span><span className={styles.modalFieldValue}>{formatTime(liveJob.completed_at)}</span></div>}
                </div>
              </div>

              <div className={styles.modalSection}>
                <h3 className={styles.modalSectionTitle}>Locations</h3>
                <div className={styles.modalGrid}>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Start</span><span className={styles.modalFieldValue}>{addressOrigin || "—"}</span></div>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Destination</span><span className={styles.modalFieldValue}>{addressDest || "—"}</span></div>
                </div>
                {addressOrigin && (
                  <a href={generateMapLink(addressOrigin, addressDest)} target="_blank" rel="noopener noreferrer" className={styles.mapLink} style={{ marginTop: 8, display: 'inline-block', fontSize: 13, fontWeight: 700, color: '#2b5d7a' }}>Open in Maps →</a>
                )}
              </div>

              {liveJob.notes && (
                <div className={styles.modalSection}>
                  <h3 className={styles.modalSectionTitle}>Move Description</h3>
                  <p className={styles.modalNotes}>{liveJob.notes}</p>
                </div>
              )}

              {liveJob.photo_paths?.length > 0 && (
                <div className={styles.modalSection}>
                  <h3 className={styles.modalSectionTitle}>Customer Photos ({liveJob.photo_paths.length})</h3>
                  <JobPhotos jobId={liveJob.id} count={liveJob.photo_paths.length} />
                </div>
              )}

              <div className={styles.modalSection}>
                <h3 className={styles.modalSectionTitle}>Crew ({jobAssignments.length}/{liveJob.movers_needed || 2})</h3>
                {jobAssignments.length === 0 ? (
                  <p style={{ fontSize: 13, color: '#777', margin: 0 }}>No movers assigned yet.</p>
                ) : (
                  <div className={styles.crewList}>
                    {jobAssignments.map(a => {
                      const m = moverMap[a.mover_id];
                      const moverStatus = getMoverHudStatus(a.tracking_status);
                      return (
                        <div key={a.id} className={styles.crewRow}>
                          <span className={styles.crewName}>{m?.fullName || "Unknown"}</span>
                          <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                            <span className={styles.badge} style={{ color: moverStatus.color, background: moverStatus.bg }}>{moverStatus.text}</span>
                            {a.tracking_status === 'completed' && (m?.stripe_onboarded && m?.stripe_account_id ? (
                              <>
                                <button
                                  className={styles.smallBtn}
                                  style={{ background: '#1e7e34', color: '#fff' }}
                                  disabled={!!pendingActionKey}
                                  onClick={() => payMoverViaStripe(a, m?.fullName || "this mover", perMoverPayout)}
                                >
                                  {pendingActionKey === `stripepay-${a.id}` ? "Sending…" : `Pay $${perMoverPayout.toFixed(2)} via Stripe`}
                                </button>
                                <button
                                  className={styles.smallBtn}
                                  style={{ background: '#e8e8e8', color: '#333' }}
                                  title="Already paid them another way (cash, Zelle, …)"
                                  disabled={!!pendingActionKey}
                                  onClick={() => markMoverPaidOut(a, m?.fullName || "this mover", perMoverPayout)}
                                >
                                  {pendingActionKey === `payout-${a.id}` ? "…" : "Paid outside Stripe"}
                                </button>
                              </>
                            ) : (
                              <>
                                <span style={{ fontSize: 11.5, color: '#a9790f', fontWeight: 600 }} title="They connect a bank in the mover app (Connect Bank Account)">No Stripe bank yet</span>
                                <button
                                  className={styles.smallBtn}
                                  style={{ background: '#1e7e34', color: '#fff' }}
                                  disabled={pendingActionKey === `payout-${a.id}`}
                                  onClick={() => markMoverPaidOut(a, m?.fullName || "this mover", perMoverPayout)}
                                >
                                  {pendingActionKey === `payout-${a.id}` ? "…" : "Mark Paid"}
                                </button>
                              </>
                            ))}
                            {a.tracking_status === 'paid_out' && a.payout_cents != null && (
                              <span style={{ fontSize: 12, color: '#555' }}>
                                ${(a.payout_cents / 100).toFixed(2)} {a.payout_method === 'stripe' ? 'via Stripe' : 'outside Stripe'}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
                {jobAssignments.some(a => a.tracking_status === 'completed') && stripeBalance && (
                  <p style={{ fontSize: 12.5, color: '#555', marginTop: 10, marginBottom: 0 }}>
                    {stripeBalance.error ? "Couldn't load your Stripe balance." : (
                      <>
                        Stripe balance: <strong>${(stripeBalance.availableCents / 100).toFixed(2)}</strong> available
                        {stripeBalance.pendingCents > 0 ? ` · $${(stripeBalance.pendingCents / 100).toFixed(2)} on its way from customer payments` : ""}
                        {stripeBalance.mode === 'test' ? " (test mode: not real money)" : ""}
                      </>
                    )}
                  </p>
                )}
                {pendingReqs.length > 0 && (
                  <p style={{ fontSize: 12.5, color: '#a9790f', fontWeight: 700, marginTop: 10 }}>{pendingReqs.length} mover request(s) awaiting approval — open Assign Crew to review.</p>
                )}
              </div>

              <div className={styles.modalSection}>
                <h3 className={styles.modalSectionTitle}>Financials</h3>
                <div className={styles.modalGrid}>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Revenue</span><span className={styles.modalFieldValue}>${revenue.toFixed(2)}</span></div>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Mover Payout (committed)</span><span className={styles.modalFieldValue}>${moverPayout.toFixed(2)}</span></div>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Profit</span><span className={styles.modalFieldValue} style={{ color: profit >= 0 ? '#1e7e34' : '#c0392b' }}>${profit.toFixed(2)}</span></div>
                  <div className={styles.modalField}><span className={styles.modalFieldLabel}>Payment Status</span><span className={styles.modalFieldValue}>{isPaidJob ? "Received" : "Not yet received"}</span></div>
                  {liveJob.tip ? <div className={styles.modalField}><span className={styles.modalFieldLabel}>Tip</span><span className={styles.modalFieldValue}>${Number(liveJob.tip).toFixed(2)}</span></div> : null}
                </div>
              </div>

              <div className={styles.modalActions}>
                {isPendingJob && (
                  <>
                    <button className={`${styles.btn} ${styles.btnSuccess}`} disabled={pendingActionKey === `approve-${liveJob.id}`} onClick={() => approveJob(liveJob.id)}>Approve</button>
                    <button className={`${styles.btn} ${styles.btnDanger}`} disabled={pendingActionKey === `deny-${liveJob.id}`} onClick={() => denyJob(liveJob.id)}>Deny</button>
                  </>
                )}
                {isActiveUnfinished && (
                  <>
                    <button className={`${styles.btn} ${styles.btnDark}`} onClick={() => { setViewingJob(null); setAssigningJob(liveJob); }}>Manage Crew</button>
                    <button className={`${styles.btn} ${styles.btnSuccess}`} disabled={pendingActionKey === `complete-${liveJob.id}`} onClick={() => markJobComplete(liveJob.id)}>Complete Job</button>
                  </>
                )}
                {isCompleteForPayment && (
                  <button className={`${styles.btn} ${styles.btnSuccess}`} disabled={pendingActionKey === `payment-${liveJob.id}`} onClick={() => markPaymentReceived(liveJob.id)}>Mark Payment Received</button>
                )}
                <button className={`${styles.btn} ${styles.btnNeutral}`} onClick={() => { setViewingJob(null); openEditModal(liveJob); }}>Edit Job</button>
                <button className={`${styles.btn} ${styles.btnDanger}`} style={{ marginLeft: 'auto' }} disabled={pendingActionKey === `delete-${liveJob.id}`} onClick={() => deleteJob(liveJob)}>
                  {pendingActionKey === `delete-${liveJob.id}` ? "Deleting…" : "Delete Job"}
                </button>
              </div>
            </div>
          </div>
        );
      })()}

      {/* --- EDIT JOB MODAL --- */}
      {editingJob && (
        <div className={styles.modalOverlay} onClick={() => setEditingJob(null)}>
          <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
            <div className={styles.modalHeaderRow}>
              <h2 className={styles.modalTitle}>Edit Move Details</h2>
              <button onClick={() => setEditingJob(null)} className={styles.closeBtn} aria-label="Close">X</button>
            </div>

            <form onSubmit={handleSaveJob}>
              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>First Name</label>
                  <input className={styles.formInput} value={editingJob.first_name || ""} onChange={(e) => setEditingJob({ ...editingJob, first_name: e.target.value })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Last Name</label>
                  <input className={styles.formInput} value={editingJob.last_name || ""} onChange={(e) => setEditingJob({ ...editingJob, last_name: e.target.value })} />
                </div>
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Phone</label>
                  <input className={styles.formInput} value={editingJob.phone || ""} onChange={(e) => setEditingJob({ ...editingJob, phone: e.target.value })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Email</label>
                  <input className={styles.formInput} value={editingJob.email || ""} onChange={(e) => setEditingJob({ ...editingJob, email: e.target.value })} />
                </div>
              </div>

              <div className={styles.formGroup} style={{ marginBottom: 12 }}>
                <label className={styles.formLabel}>Pickup Address</label>
                <input className={styles.formInput} value={editingJob.address || ""} onChange={(e) => setEditingJob({ ...editingJob, address: e.target.value })} />
              </div>

              <div className={styles.formGroup} style={{ marginBottom: 12 }}>
                <label className={styles.formLabel}>Dropoff Address</label>
                <input className={styles.formInput} value={editingJob.second_address || ""} onChange={(e) => setEditingJob({ ...editingJob, second_address: e.target.value })} />
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Date</label>
                  <input type="date" className={styles.formInput} value={editingJob.date || ""} onChange={(e) => setEditingJob({ ...editingJob, date: e.target.value })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Time</label>
                  <input type="time" className={styles.formInput} value={editingJob.time || ""} onChange={(e) => setEditingJob({ ...editingJob, time: e.target.value })} />
                </div>
              </div>

              <div className={styles.formRow}>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Hours</label>
                  <input type="number" className={styles.formInput} value={editingJob.hours || ""} onChange={(e) => setEditingJob({ ...editingJob, hours: e.target.value })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Movers Needed</label>
                  <input type="number" className={styles.formInput} value={editingJob.movers_needed || ""} onChange={(e) => setEditingJob({ ...editingJob, movers_needed: e.target.value })} />
                </div>
                <div className={styles.formGroup}>
                  <label className={styles.formLabel}>Rate ($/hr)</label>
                  <input type="number" className={styles.formInput} value={editingJob.customer_price_per_hour || ""} onChange={(e) => setEditingJob({ ...editingJob, customer_price_per_hour: e.target.value })} />
                </div>
              </div>

              <div className={styles.formGroup} style={{ marginBottom: 12 }}>
                <label className={styles.formLabel}>Quoted Price Override (optional)</label>
                <input type="number" className={styles.formInput} value={editingJob.quoted_price || ""} onChange={(e) => setEditingJob({ ...editingJob, quoted_price: e.target.value })} />
              </div>

              <div className={styles.formGroup} style={{ marginBottom: 20 }}>
                <label className={styles.formLabel}>Notes</label>
                <textarea className={styles.formInput} style={{ minHeight: "80px", resize: "vertical" }} value={editingJob.notes || ""} onChange={(e) => setEditingJob({ ...editingJob, notes: e.target.value })} />
              </div>

              <div style={{ display: "flex", gap: "10px" }}>
                <button type="submit" className={`${styles.btn} ${styles.btnSuccess}`} style={{ width: 'auto', padding: '10px 18px' }} disabled={savingJob}>{savingJob ? "Saving…" : "Save Changes"}</button>
                <button type="button" onClick={() => setEditingJob(null)} className={`${styles.btn} ${styles.btnNeutral}`} style={{ width: 'auto', padding: '10px 18px' }}>Cancel</button>
                <button type="button" onClick={() => deleteJob(editingJob)} className={`${styles.btn} ${styles.btnDanger}`} style={{ width: 'auto', padding: '10px 18px', marginLeft: 'auto' }} disabled={pendingActionKey === `delete-${editingJob.id}`}>
                  {pendingActionKey === `delete-${editingJob.id}` ? "Deleting…" : "Delete Job"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* --- ASSIGN CREW MODAL --- */}
      {assigningJob && (() => {
        const jobPendingRequests = jobRequests.filter(r => r.job_id === assigningJob.id && r.status === 'pending');
        const jobAssignments = assignments[assigningJob.id] || [];
        const cName = [assigningJob.first_name, assigningJob.last_name].filter(Boolean).join(' ') || assigningJob.customer_name || "Unknown Client";

        return (
          <div className={styles.modalOverlay} onClick={() => setAssigningJob(null)}>
            <div className={styles.modalContent} onClick={(e) => e.stopPropagation()}>
              <div className={styles.modalHeaderRow} style={{ marginBottom: 4 }}>
                <h2 className={styles.modalTitle}>Assign Crew</h2>
                <button onClick={() => setAssigningJob(null)} className={styles.closeBtn} aria-label="Close">X</button>
              </div>
              <p style={{ margin: "0 0 10px", color: "#555", fontSize: "13px" }}>{cName} — {formatDate(assigningJob.date || assigningJob.move_date)}</p>

              <h3 className={styles.modalSectionTitle} style={{ marginTop: 16 }}>Pending Requests ({jobPendingRequests.length})</h3>
              {jobPendingRequests.length === 0 ? (
                <p style={{ color: "#777", fontSize: "13px" }}>No movers have requested this job yet.</p>
              ) : (
                jobPendingRequests.map((req) => (
                  <div key={req.id} className={styles.requestRow}>
                    <span style={{ fontWeight: "600", color: "#111" }}>{moverMap[req.mover_id]?.fullName || "Unknown Mover"}</span>
                    <div style={{ display: "flex", gap: "8px" }}>
                      <button
                        className={styles.smallBtn}
                        style={{ background: "#1e7e34", color: "#fff" }}
                        disabled={pendingActionKey === `accept-${req.id}`}
                        onClick={() => acceptMoverRequest(req.id, assigningJob.id, req.mover_id)}
                      >
                        {pendingActionKey === `accept-${req.id}` ? "…" : "Approve"}
                      </button>
                      <button
                        className={styles.smallBtn}
                        style={{ background: "#c0392b", color: "#fff" }}
                        disabled={pendingActionKey === `denyreq-${req.id}`}
                        onClick={() => denyMoverRequest(req.id)}
                      >
                        {pendingActionKey === `denyreq-${req.id}` ? "…" : "Deny"}
                      </button>
                    </div>
                  </div>
                ))
              )}

              <h3 className={styles.modalSectionTitle} style={{ marginTop: 20 }}>Currently Assigned ({jobAssignments.length}/{assigningJob.movers_needed || 2})</h3>
              {jobAssignments.length === 0 ? (
                <p style={{ color: "#777", fontSize: "13px" }}>No movers assigned yet.</p>
              ) : (
                jobAssignments.map((a) => (
                  <div key={a.id} className={styles.assignedRow}>
                    <span style={{ fontWeight: "600", color: "#111" }}>
                      {moverMap[a.mover_id]?.fullName || "Unknown Mover"} <span style={{ color: "#777", fontWeight: "normal", fontSize: "12px" }}>({a.tracking_status})</span>
                    </span>
                    <button
                      className={styles.smallBtn}
                      style={{ background: "#e8e8e8", color: "#333" }}
                      disabled={pendingActionKey === `toggle-${assigningJob.id}-${a.mover_id}`}
                      onClick={() => toggleAssignment(assigningJob.id, a.mover_id, true)}
                    >
                      {pendingActionKey === `toggle-${assigningJob.id}-${a.mover_id}` ? "…" : "Remove"}
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        );
      })()}
    </div>
  );
}
