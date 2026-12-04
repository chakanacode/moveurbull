"use client";
import styles from "./MoverJobCard.module.css";
import { PinIcon, FlagIcon, ClockIcon, UsersIcon, NoteIcon, CopyIcon, DirectionsIcon } from "./MoverIcons";

// One card used for every move list on the mover dashboard (available,
// pending, scheduled, in progress, completed) — a single consistent layout
// instead of four near-duplicate blocks. `statusTone` drives the badge
// color; `children` is the status-specific action row (Request/Pass,
// Cancel Request, etc.) each call site in app/mover/page.js supplies.
export default function MoverJobCard({
  job,
  statusLabel,
  statusTone = "scheduled",
  dimmed = false,
  showNotes = true,
  showLocationActions = true,
  payLabel = "Estimated Earnings",
  hourlyPay = 20,
  onOpenMaps,
  onCopyAddress,
  formatDateTime,
  extra,
  children,
}) {
  const start = job.pickup_address || job.address || "Address not provided";
  const hasDestination = Boolean(job.dropoff_address || job.second_address);
  const destination = job.dropoff_address || job.second_address || "Destination not provided";
  const { date: formattedDate, time: formattedTime } = formatDateTime(
    job.move_date || job.date,
    job.move_time || job.time
  );
  const totalPay = hourlyPay * (job.hours || 0);

  const toneClass = {
    available: styles.toneAvailable,
    pending: styles.tonePending,
    scheduled: styles.toneScheduled,
    active: styles.toneActive,
    completed: styles.toneCompleted,
  }[statusTone] || styles.toneScheduled;

  return (
    <div className={`${styles.card} ${dimmed ? styles.dimmed : ""}`}>
      <div className={styles.topRow}>
        <h3 className={styles.title}>{start}</h3>
        {statusLabel && <span className={`${styles.statusBadge} ${toneClass}`}>{statusLabel}</span>}
      </div>

      <div className={styles.locations}>
        <div className={styles.locationRow}>
          <PinIcon className={styles.locationIcon} />
          <span className={styles.locationText}>{start}</span>
          {showLocationActions && (
            <div className={styles.locationActions}>
              <button type="button" className={styles.iconBtn} aria-label="Copy starting address" onClick={() => onCopyAddress(start)}>
                <CopyIcon width={14} height={14} />
              </button>
              <button type="button" className={styles.iconBtn} aria-label="Get directions" onClick={() => onOpenMaps(start, null)}>
                <DirectionsIcon width={14} height={14} />
              </button>
            </div>
          )}
        </div>
        <div className={styles.locationRow}>
          <FlagIcon className={styles.locationIcon} />
          <span className={`${styles.locationText} ${hasDestination ? "" : styles.locationTextMuted}`}>{destination}</span>
          {showLocationActions && hasDestination && (
            <div className={styles.locationActions}>
              <button type="button" className={styles.iconBtn} aria-label="Copy destination address" onClick={() => onCopyAddress(destination)}>
                <CopyIcon width={14} height={14} />
              </button>
              <button type="button" className={styles.iconBtn} aria-label="Get directions" onClick={() => onOpenMaps(start, destination)}>
                <DirectionsIcon width={14} height={14} />
              </button>
            </div>
          )}
        </div>
      </div>

      <div className={styles.meta}>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}>Date &amp; time</span>
          <span className={styles.metaValue}>{formattedDate} &middot; {formattedTime}</span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}><ClockIcon width={12} height={12} /> Duration</span>
          <span className={styles.metaValue}>{job.hours ? `${job.hours} hrs` : "TBD"}</span>
        </div>
        <div className={styles.metaItem}>
          <span className={styles.metaLabel}><UsersIcon width={12} height={12} /> Crew</span>
          <span className={styles.metaValue}>{job.movers_assigned ?? 0}/{job.movers_needed ?? "?"} assigned</span>
        </div>
      </div>

      {showNotes && job.notes && (
        <div className={styles.notes}>
          <NoteIcon width={14} height={14} className={styles.notesIcon} />
          <p className={styles.notesText}>{job.notes}</p>
        </div>
      )}

      {extra}

      <div className={styles.earnings}>
        <span className={styles.earningsLabel}>{payLabel}</span>
        <span className={styles.earningsCalc}>${hourlyPay}/hr &times; {job.hours || 0} hrs = <strong>${totalPay}</strong></span>
        <span className={styles.earningsTips}>+ tips, not guaranteed</span>
      </div>

      {children && <div className={styles.actions}>{children}</div>}
    </div>
  );
}
