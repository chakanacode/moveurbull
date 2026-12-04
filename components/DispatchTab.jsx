"use client";
import React, { useState, useEffect } from "react";
import { toast } from "react-hot-toast";

const buildMoverMap = (moversArray) => {
  const map = {};
  moversArray.forEach((m) => {
    const fullName = [m.first_name, m.last_name].filter(Boolean).join(" ").trim() || m.name || "Unknown Mover";
    map[m.user_id] = { ...m, fullName };
  });
  return map;
};

export default function DispatchTab({ jobs, assignments, movers, onOpenMover }) {
  const [currentTime, setCurrentTime] = useState(new Date());

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 60000);
    return () => clearInterval(timer);
  }, []);

  const dispatchJobs = jobs.filter(job => job.status !== 'completed' && job.status !== 'cancelled');
  const moverMap = buildMoverMap(movers);

  const getElapsedTime = (startedAt) => {
    if (!startedAt) return "Not Started";
    const start = new Date(startedAt);
    const diffMs = currentTime - start;
    const diffHrs = Math.floor(diffMs / 3600000);
    const diffMins = Math.floor((diffMs % 3600000) / 60000);
    return `${diffHrs}h ${diffMins}m`;
  };

  const formatStatus = (status) => {
    const statuses = {
      assigned: { text: "ASSIGNED", color: "#555", bg: "#e8e8e8" },
      accepted: { text: "ACCEPTED", color: "#12261d", bg: "#e8e0d0" },
      en_route: { text: "ON THE WAY", color: "#d4a017", bg: "#fcf4d9" },
      in_progress: { text: "MOVE STARTED", color: "#1e7e34", bg: "#e8f0eb" },
      completed: { text: "FINISHED", color: "#fff", bg: "#1e7e34" }
    };
    return statuses[status] || statuses.assigned;
  };

  return (
    <div>
      <h1 style={styles.pageTitle}>Live & Upcoming Dispatch</h1>
      
      {dispatchJobs.length === 0 ? (
        <div style={{...styles.card, textAlign: 'center', padding: '40px'}}>
          <h3 style={{color: '#555'}}>No upcoming or active moves.</h3>
        </div>
      ) : (
        <div style={styles.grid}>
          {dispatchJobs.map(job => {
            const jobAssignments = assignments[job.id] || [];
            
            return (
              <div key={job.id} style={styles.card}>
                
                <div style={styles.detailsGrid}>
                  <div style={styles.gridItem}>
                    <span style={styles.label}>Start Location</span>
                    <p style={styles.value}>{job.pickup_address || job.address || "TBD"}</p>
                  </div>
                  <div style={styles.gridItem}>
                    <span style={styles.label}>End Location</span>
                    <p style={styles.value}>{job.dropoff_address || job.second_address || "TBD"}</p>
                  </div>
                  
                  <div style={styles.gridItem}>
                    <span style={styles.label}>Date</span>
                    <p style={styles.value}>{job.move_date || job.date || "TBD"}</p>
                  </div>
                  <div style={styles.gridItem}>
                    <span style={styles.label}>Time</span>
                    <p style={styles.value}>{job.move_time || job.time || "TBD"}</p>
                  </div>

                  <div style={styles.gridItem}>
                    <span style={styles.label}>Est. Duration</span>
                    <p style={styles.value}>{job.hours ? `${job.hours} Hours` : "TBD"}</p>
                  </div>
                  <div style={styles.gridItem}>
                    <span style={styles.label}>Movers Needed</span>
                    <p style={styles.value}>{job.movers_needed || 2}</p>
                  </div>
                </div>

                {job.started_at && (
                  <div style={styles.timerBadge}>
                    ⏱ In Progress: {getElapsedTime(job.started_at)}
                  </div>
                )}

                <div style={styles.divider}></div>

                <div>
                  <span style={styles.label}>Assigned Team</span>
                  <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '8px' }}>
                    {jobAssignments.length === 0 ? (
                      <p style={{ fontSize: '13px', color: '#888', fontStyle: 'italic', margin: 0 }}>Pending assignments...</p>
                    ) : (
                      jobAssignments.map(a => {
                        const m = moverMap[a.mover_id];
                        const uiStatus = formatStatus(a.tracking_status);
                        
                        return (
                          <div key={a.id} style={styles.teamMemberRow}>
                            <div>
                              <strong style={styles.clickableName} onClick={() => onOpenMover(m)}>
                                {m?.fullName || "Unknown Mover"}
                              </strong>
                              <p style={{ margin: '2px 0 0 0', fontSize: '12px', color: '#666' }}>
                                {m?.phone || "No phone on file"}
                              </p>
                            </div>
                            <span style={{ ...styles.statusBadge, color: uiStatus.color, backgroundColor: uiStatus.bg }}>
                              {uiStatus.text}
                            </span>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                {job.status === 'active' && (
                  <div style={{ display: 'flex', gap: '10px', marginTop: '20px' }}>
                    <button style={{...styles.btnSmall, flex: 1, background: '#c0392b', color: '#fff'}} onClick={() => toast.success("Stop command issued.")}>Force Stop</button>
                    <button style={{...styles.btnSmall, flex: 1, background: '#e8e0d0', color: '#12261d'}} onClick={() => toast.success("Team notified.")}>Message Team</button>
                  </div>
                )}

              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
const styles = {
  pageTitle: { color: "#12261d", marginBottom: "30px", fontSize: "28px", fontWeight: "bold" },
  grid: { display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(400px, 1fr))", gap: "24px" },
  card: { background: "#fff", padding: "24px", borderRadius: "12px", boxShadow: "0 4px 12px rgba(0,0,0,0.08)", borderTop: "6px solid #d4a017" },
  detailsGrid: { display: "grid", gridTemplateColumns: "1fr 1fr", gap: "16px", marginBottom: "16px" },
  gridItem: { display: "flex", flexDirection: "column", gap: "4px" },
  label: { fontSize: "11px", color: "#888", textTransform: "uppercase", letterSpacing: "1px", fontWeight: "bold" },
  value: { margin: 0, color: "#12261d", fontSize: "15px", fontWeight: "600" },
  divider: { height: "1px", background: "#eee", margin: "20px 0" },
  timerBadge: { background: '#0f3d2e', color: '#d4a017', padding: '8px 12px', borderRadius: '6px', fontWeight: 'bold', fontFamily: 'monospace', fontSize: '14px', textAlign: 'center', marginTop: '16px' },
  teamMemberRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', background: '#f8f9fa', padding: '12px', borderRadius: '8px', border: '1px solid #eaeaea' },
  clickableName: { fontWeight: "800", color: "#12261d", cursor: "pointer", textDecoration: "underline", fontSize: "14px" },
  statusBadge: { padding: "4px 10px", borderRadius: "6px", fontSize: "11px", fontWeight: "bold", letterSpacing: "0.5px" },
  btnSmall: { border: "none", padding: "8px 16px", borderRadius: "6px", cursor: "pointer", fontWeight: "bold", fontSize: "13px", transition: "0.2s" },
};