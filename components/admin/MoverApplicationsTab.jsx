"use client";
// /admin → "Mover Applications": review Become-a-Bull applicants and
// approve / reject them. Decisions go through /api/admin/mover-applications
// (service role), guarded by ADMIN_REVIEW_KEY — entered once per browser
// session (the operator's sign-in is checked server-side).
import { useState } from "react";
import { toast } from "react-hot-toast";
import { supabase } from "@/lib/supabase";
import { movingExperienceLabel } from "@/lib/moverApplication";
import adminStyles from "@/app/admin/admin.module.css";
import styles from "./MoverApplicationsTab.module.css";

// "pending + onboarding finished" is what actually needs a decision.
export function getApplicationBuckets(movers) {
  const list = movers.filter((m) => m.application_status !== undefined);
  return {
    review: list.filter((m) => m.application_status === "pending" && m.onboarding_completed_at),
    incomplete: list.filter((m) => m.application_status === "pending" && !m.onboarding_completed_at),
    approved: list.filter((m) => m.application_status === "approved"),
    rejected: list.filter((m) => m.application_status === "rejected"),
  };
}

const fmtDate = (v) => {
  if (!v) return "—";
  const d = /^\d{4}-\d{2}-\d{2}$/.test(v) ? new Date(`${v}T00:00:00`) : new Date(v);
  return Number.isNaN(d.getTime()) ? v : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
};

const yesNo = (v) => (v === true ? "Yes" : v === false ? "No" : "—");

function Detail({ label, children }) {
  return (
    <div className={styles.detail}>
      <span className={styles.detailLabel}>{label}</span>
      <span className={styles.detailValue}>{children || "—"}</span>
    </div>
  );
}

function ApplicationCard({ mover, onDecide, busyKey }) {
  const [note, setNote] = useState("");
  const name = [mover.first_name, mover.last_name].filter(Boolean).join(" ") || "Unnamed applicant";
  const status = mover.application_status;
  const done = Boolean(mover.onboarding_completed_at);
  const busy = busyKey?.startsWith(`${mover.user_id}:`);

  return (
    <article className={styles.card}>
      <header className={styles.cardHead}>
        <div>
          <h3 className={styles.name}>{name}</h3>
          <p className={styles.meta}>
            {mover.email || "no email"} · {mover.phone || "no phone"} · Registered {fmtDate(mover.created_at)}
          </p>
        </div>
        <span className={`${styles.pill} ${styles[`pill_${status}`] || ""}`}>
          {status === "pending" ? (done ? "Pending review" : "Profile incomplete") : status}
        </span>
      </header>

      {done ? (
        <div className={styles.grid}>
          <Detail label="Date of birth">{fmtDate(mover.date_of_birth)}</Detail>
          <Detail label="Home address">{mover.home_address}</Detail>
          <Detail label="Moving experience">{movingExperienceLabel(mover.moving_experience)}</Detail>
          <Detail label="Transportation">
            {yesNo(mover.has_transportation)}
            {mover.transportation_details ? ` — ${mover.transportation_details}` : ""}
          </Detail>
          <Detail label="Submitted">{fmtDate(mover.onboarding_completed_at)}</Detail>
          {/* No longer asked for (Jan 2027); shown only for older applications that have them. */}
          {mover.available_days?.length > 0 && (
            <Detail label="Available days">{mover.available_days.join(", ")}</Detail>
          )}
          {mover.has_drivers_license != null && (
            <Detail label="Driver's license">{yesNo(mover.has_drivers_license)}</Detail>
          )}
          {(mover.emergency_contact_name || mover.emergency_contact_phone) && (
            <Detail label="Emergency contact">
              {[mover.emergency_contact_name, mover.emergency_contact_phone].filter(Boolean).join(" · ")}
            </Detail>
          )}
          {mover.skills?.length > 0 && (
            <div className={styles.wide}>
              <Detail label="Skills">{mover.skills.join(", ")}</Detail>
            </div>
          )}
          {mover.previous_work_experience && (
            <div className={styles.wide}>
              <Detail label="Previous work experience">{mover.previous_work_experience}</Detail>
            </div>
          )}
          {mover.licenses_and_id && (
            <div className={styles.wide}>
              <Detail label="Licenses / ID">{mover.licenses_and_id}</Detail>
            </div>
          )}
        </div>
      ) : (
        <p className={styles.incomplete}>This applicant created an account but hasn&apos;t finished their profile yet.</p>
      )}

      {mover.review_note && status !== "pending" && (
        <p className={styles.reviewNote}>Review note: “{mover.review_note}”</p>
      )}

      <footer className={styles.actions}>
        {status !== "approved" && done && (
          <input
            className={`${adminStyles.formInput} ${styles.noteInput}`}
            placeholder="Optional note to the applicant (shown if rejected)"
            value={note}
            maxLength={500}
            onChange={(e) => setNote(e.target.value)}
          />
        )}
        <div className={styles.buttons}>
          {status !== "approved" && done && (
            <button className={`${adminStyles.btn} ${adminStyles.btnSuccess}`} disabled={busy} onClick={() => onDecide(mover, "approved", note)}>
              Approve
            </button>
          )}
          {status !== "rejected" && done && (
            <button className={`${adminStyles.btn} ${adminStyles.btnDanger}`} disabled={busy} onClick={() => onDecide(mover, "rejected", note)}>
              {status === "approved" ? "Revoke access" : "Reject"}
            </button>
          )}
          {status === "rejected" && (
            <button className={`${adminStyles.btn} ${adminStyles.btnNeutral}`} disabled={busy} onClick={() => onDecide(mover, "pending", "")}>
              Move back to review
            </button>
          )}
        </div>
      </footer>
    </article>
  );
}

const FILTERS = [
  { key: "review", label: "Needs review" },
  { key: "incomplete", label: "Incomplete" },
  { key: "approved", label: "Approved" },
  { key: "rejected", label: "Rejected" },
];

export default function MoverApplicationsTab({ movers, onChanged }) {
  const [filter, setFilter] = useState("review");
  const [busyKey, setBusyKey] = useState(null);

  const migrated = movers.length === 0 || movers.some((m) => m.application_status !== undefined);
  const buckets = getApplicationBuckets(movers);
  const shown = [...buckets[filter]].sort(
    (a, b) => new Date(b.onboarding_completed_at || b.created_at || 0) - new Date(a.onboarding_completed_at || a.created_at || 0)
  );


  const decide = async (mover, decision, note) => {
    const name = [mover.first_name, mover.last_name].filter(Boolean).join(" ") || "this applicant";
    if (decision === "rejected" && !window.confirm(`${mover.application_status === "approved" ? "Revoke access for" : "Reject"} ${name}?`)) return;
    setBusyKey(`${mover.user_id}:${decision}`);
    try {
      const res = await fetch("/api/admin/mover-applications", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${(await supabase.auth.getSession()).data?.session?.access_token || ""}`,
        },
        body: JSON.stringify({ userId: mover.user_id, decision, note }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) toast.error(data.error || "Couldn't update the application.");
      else {
        toast.success(decision === "approved" ? `${name} approved — welcome to the herd!` : decision === "rejected" ? `${name} marked as not approved.` : `${name} moved back to review.`);
        if (data.emailSent === false) toast.error(`${name} is approved, but the approval email didn't send. Please let them know yourself.`, { duration: 10000 });
        await onChanged?.();
      }
    } catch {
      toast.error("Network error — try again.");
    }
    setBusyKey(null);
  };

  if (!migrated) {
    return (
      <div className={styles.setup}>
        <strong>Mover applications aren&apos;t set up yet.</strong> Run{" "}
        <code>supabase/migrations/20261115_mover_applications.sql</code> in the Supabase SQL editor, then reload this page.
      </div>
    );
  }

  return (
    <div>
      <div className={styles.toolbar}>
        <div className={styles.filters} role="tablist" aria-label="Application status">
          {FILTERS.map((f) => (
            <button
              key={f.key}
              role="tab"
              aria-selected={filter === f.key}
              className={filter === f.key ? adminStyles.tabActive : adminStyles.tab}
              onClick={() => setFilter(f.key)}
            >
              {f.label} <span className={adminStyles.tabCount}>{buckets[f.key].length}</span>
            </button>
          ))}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className={adminStyles.resultsSummary}>No applications here.</p>
      ) : (
        <div className={styles.list}>
          {shown.map((m) => (
            <ApplicationCard key={m.user_id} mover={m} onDecide={decide} busyKey={busyKey} />
          ))}
        </div>
      )}
    </div>
  );
}
