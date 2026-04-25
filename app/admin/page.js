"use client";
import Header from "@/components/Header";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";

export default function AdminPage() {
  const [jobs, setJobs] = useState([]);
  const [requests, setRequests] = useState({});
  const [movers, setMovers] = useState({});
  const [assignments, setAssignments] = useState({});

  useEffect(() => {
    fetchJobs();
    fetchMovers();
    fetchAssignments();
  }, []);

  const fetchJobs = async () => {
    const { data } = await supabase.from("jobs").select("*");
    setJobs(data || []);
  };

  const fetchMovers = async () => {
    const { data } = await supabase.from("movers").select("*");

    const map = {};
    data?.forEach((m) => {
      map[m.user_id] = m;
    });

    setMovers(map);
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

  const fetchRequests = async (jobId) => {
    const { data } = await supabase
      .from("job_requests")
      .select("*")
      .eq("job_id", jobId)
      .eq("status", "pending"); // only pending

    setRequests((prev) => ({ ...prev, [jobId]: data }));
  };

  const approveMover = async (job, moverId) => {
    if (job.movers_assigned >= job.movers_needed) {
      alert("Job already full");
      return;
    }

    // assign mover
    await supabase.from("job_assignments").insert([
      { job_id: job.id, mover_id: moverId }
    ]);

    // update job count
    await supabase
      .from("jobs")
      .update({ movers_assigned: job.movers_assigned + 1 })
      .eq("id", job.id);

    // update request status
    await supabase
      .from("job_requests")
      .update({ status: "approved" })
      .eq("job_id", job.id)
      .eq("mover_id", moverId);

    alert("Mover approved!");

    fetchJobs();
    fetchAssignments();
    fetchRequests(job.id);
  };

  const rejectMover = async (reqId, jobId) => {
    await supabase
      .from("job_requests")
      .update({ status: "rejected" })
      .eq("id", reqId);

    fetchRequests(jobId);
  };

  return (
    <div>
    <div style={styles.page}>
      <div style={styles.container}>
        <h1 style={styles.title}>Admin Dashboard</h1>

        {jobs.map((job) => {
          const jobAssignments = assignments[job.id] || [];
          const isFull = job.movers_assigned >= job.movers_needed;

          return (
            <div key={job.id} style={styles.card}>
              <div style={styles.headerRow}>
                <h3 style={styles.address}>{job.address}</h3>
                <span style={{
                  ...styles.count,
                  color: isFull ? "#1e7e34" : "#c0392b"
                }}>
                  {job.movers_assigned}/{job.movers_needed}
                </span>
              </div>

              {/* Assigned Movers */}
              <h4 style={styles.subTitle}>Assigned Movers</h4>
              {jobAssignments.length === 0 && <p style={styles.subtle}>None yet</p>}

              {jobAssignments.map((a) => {
                const mover = movers[a.mover_id];
                return (
                  <div key={a.id} style={styles.rowItem}>
                    <strong>{mover?.name}</strong> — {mover?.phone} <br />
                    <span style={styles.subtle}>
                      Zip: {mover?.zip_code || "—"} | 
                      Available Today: {mover?.available_today ? " Yes" : " No"}
                    </span>
                  </div>
                );
              })}

              {/* Load Requests */}
              <button style={styles.buttonOutline} onClick={() => fetchRequests(job.id)}>
                Load Requests
              </button>

              {/* Requests */}
              {(requests[job.id] || []).map((req) => {
                const mover = movers[req.mover_id];

                return (
                  <div key={req.id} style={styles.requestCard}>
                    <p><strong>{mover?.name}</strong></p>
                    <p style={styles.subtle}>{mover?.phone}</p>
                    <p style={styles.subtle}>
                      Zip: {mover?.zip_code || "—"} | 
                      Available Today: {mover?.available_today ? " Yes" : " No"}
                    </p>

                    <div style={{ display: "flex", gap: 10 }}>
                      <button
                        style={styles.button}
                        onClick={() => approveMover(job, req.mover_id)}
                        disabled={isFull}
                      >
                        {isFull ? "Full" : "Approve"}
                      </button>

                      <button
                        style={styles.buttonReject}
                        onClick={() => rejectMover(req.id, job.id)}
                      >
                        Reject
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    background: "linear-gradient(to bottom, #0f3d2e, #1f5f46)",
    padding: "40px 20px",
  },

  container: {
    maxWidth: "1000px",
    margin: "0 auto",
  },

  title: {
    color: "#fff",
    marginBottom: "20px",
  },

  card: {
    background: "#e8e0d0",
    padding: "20px",
    borderRadius: "14px",
    marginBottom: "20px",
  },

  headerRow: {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: "10px",
  },

  address: {
    color: "#0f3d2e",
  },

  count: {
    fontWeight: "bold",
  },

  subTitle: {
    marginTop: "10px",
    color: "#0f3d2e",
  },

  subtle: {
    color: "#555",
  },

  rowItem: {
    padding: "6px 0",
  },

  requestCard: {
    background: "#fff",
    padding: "12px",
    borderRadius: "10px",
    marginTop: "10px",
  },

  button: {
    flex: 1,
    padding: "10px",
    borderRadius: "8px",
    background: "#d4a017",
    color: "#0f3d2e",
    border: "none",
    cursor: "pointer",
    fontWeight: "600",
  },

  buttonReject: {
    flex: 1,
    padding: "10px",
    borderRadius: "8px",
    background: "#c0392b",
    color: "#fff",
    border: "none",
    cursor: "pointer",
    fontWeight: "600",
  },

  buttonOutline: {
    marginTop: "10px",
    width: "100%",
    padding: "10px",
    borderRadius: "8px",
    background: "transparent",
    color: "#0f3d2e",
    border: "2px solid #0f3d2e",
    cursor: "pointer",
  },
};