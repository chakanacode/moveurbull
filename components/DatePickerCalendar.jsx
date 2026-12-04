"use client";
import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import {
  format,
  addDays,
  addMonths,
  subMonths,
  startOfMonth,
  startOfWeek,
  isSameDay,
  isSameMonth,
  isBefore,
  isToday as isTodayFn,
  startOfDay,
  parseISO,
} from "date-fns";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

// Reusable "move date" field + calendar modal — replaces the native
// <input type="date"> on the booking form. Keeps the exact same external
// contract the old input had: `value` is a "yyyy-MM-dd" string (or ""),
// `onChange` is called with a new "yyyy-MM-dd" string. Nothing downstream
// (bookMove, the Supabase insert, pricing) needed to change because of
// that — this component only replaces the UI, not the stored value shape.
export default function DatePickerCalendar({ value, onChange }) {
  const [open, setOpen] = useState(false);
  // Portals need `document` to exist, which isn't true during SSR — this
  // flips true after mount, so the first render (server + client) matches
  // (nothing rendered into the portal yet) and only the browser ever tries
  // to create one, avoiding a hydration mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);

  const selectedDate = value ? parseISO(value) : null;
  const [viewMonth, setViewMonth] = useState(selectedDate || new Date());

  // Was a popover anchored right below the field — at this field's
  // position (low in a long booking form), that routinely ran off the
  // bottom of the viewport or visually collided with the Confirm Booking
  // button and the section below it ("its chopped when you open it").
  // A centered modal (position:fixed, via a portal straight to
  // document.body so no ancestor's own transform/stacking context can
  // constrain it) is always fully visible regardless of scroll position.
  useEffect(() => {
    const handleEscape = (e) => { if (e.key === "Escape") setOpen(false); };
    if (open) document.addEventListener("keydown", handleEscape);
    return () => document.removeEventListener("keydown", handleEscape);
  }, [open]);

  const today = startOfDay(new Date());

  // Always exactly 6 rows (42 cells), regardless of how many weeks the
  // month actually spans (28-31 days can land on 4, 5, or 6 calendar
  // rows) — padding out to a fixed count is what keeps the modal's own
  // height constant across months instead of growing/shrinking as you
  // navigate.
  const gridStart = startOfWeek(startOfMonth(viewMonth));
  const days = Array.from({ length: 42 }, (_, i) => addDays(gridStart, i));

  const selectDay = (day) => {
    if (isBefore(day, today)) return; // past dates are disabled, not just styled
    onChange(format(day, "yyyy-MM-dd"));
    setOpen(false);
  };

  const goToday = () => {
    setViewMonth(today);
    selectDay(today);
  };

  return (
    <div style={{ position: "relative" }}>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="moveDateField"
        style={styles.fieldButton}
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-label="Move date"
      >
        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#d5aa4c" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" style={{ flexShrink: 0 }}>
          <rect x="3" y="5" width="18" height="16" rx="2" />
          <path d="M8 3v4M16 3v4M3 10h18" />
        </svg>
        <span style={{ ...styles.fieldText, color: selectedDate ? "#163b32" : "#8d9a93" }}>
          {selectedDate ? format(selectedDate, "EEE, MMM d, yyyy") : "Select your moving date"}
        </span>
      </button>

      {mounted && open && createPortal(
        <div style={styles.backdrop} onClick={() => setOpen(false)}>
          <div
            style={styles.modal}
            role="dialog"
            aria-modal="true"
            aria-label="Choose a move date"
            // Stop a click inside the calendar from bubbling to the
            // backdrop and closing it.
            onClick={(e) => e.stopPropagation()}
          >
            <div style={styles.header}>
              <button type="button" onClick={() => setViewMonth((m) => subMonths(m, 1))} aria-label="Previous month" className="calNavBtn" style={styles.navBtn}>
                ‹
              </button>
              {/* Was a plain "October 2026" label — per feedback, jumping
                  straight to a given month/year shouldn't require clicking
                  ‹ › one month at a time. Both selects just rebuild
                  viewMonth (day pinned to 1 so e.g. jumping from Jan 31 to
                  Feb never rolls over into March); the actual day grid
                  below reacts to viewMonth exactly like it already did for
                  ‹ ›, nothing else about month navigation changed. */}
              <div style={styles.monthYearGroup}>
                <select
                  value={viewMonth.getMonth()}
                  onChange={(e) => setViewMonth((m) => new Date(m.getFullYear(), Number(e.target.value), 1))}
                  className="calMonthYearSelect"
                  style={styles.monthYearSelect}
                  aria-label="Select month"
                >
                  {Array.from({ length: 12 }, (_, m) => (
                    <option key={m} value={m}>{format(new Date(2000, m, 1), "MMMM")}</option>
                  ))}
                </select>
                <select
                  value={viewMonth.getFullYear()}
                  onChange={(e) => setViewMonth((m) => new Date(Number(e.target.value), m.getMonth(), 1))}
                  className="calMonthYearSelect"
                  style={styles.monthYearSelect}
                  aria-label="Select year"
                >
                  {Array.from({ length: 6 }, (_, i) => today.getFullYear() + i).map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
              </div>
              <button type="button" onClick={() => setViewMonth((m) => addMonths(m, 1))} aria-label="Next month" className="calNavBtn" style={styles.navBtn}>
                ›
              </button>
            </div>

            <div style={styles.weekRow}>
              {WEEKDAYS.map((d) => (
                <span key={d} style={styles.weekday}>{d}</span>
              ))}
            </div>

            <div style={styles.grid}>
              {days.map((day) => {
                const disabled = isBefore(day, today);
                const inMonth = isSameMonth(day, viewMonth);
                const selected = selectedDate && isSameDay(day, selectedDate);
                const isTodayDate = isTodayFn(day);
                return (
                  <button
                    key={day.toISOString()}
                    type="button"
                    disabled={disabled}
                    onClick={() => selectDay(day)}
                    className="calDay"
                    style={{
                      ...styles.dayBtn,
                      ...(inMonth ? {} : styles.dayBtnMuted),
                      ...(disabled ? styles.dayBtnDisabled : {}),
                      ...(isTodayDate && !selected ? styles.dayBtnToday : {}),
                      ...(selected ? styles.dayBtnSelected : {}),
                    }}
                    aria-label={format(day, "EEEE, MMMM d, yyyy")}
                    aria-current={isTodayDate ? "date" : undefined}
                    aria-pressed={selected}
                  >
                    {format(day, "d")}
                  </button>
                );
              })}
            </div>

            <div style={styles.footer}>
              <button type="button" onClick={goToday} className="calTodayBtn" style={styles.todayBtn}>
                Today
              </button>
              <button type="button" onClick={() => setOpen(false)} className="calCloseBtn" style={styles.closeBtn} aria-label="Close calendar">
                Close
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Scoped pseudo-states (:hover/:disabled/:focus-visible) that inline
          style objects can't express. */}
      <style jsx>{`
        .moveDateField:focus-visible {
          outline: 2px solid #d4a017;
          outline-offset: 2px;
        }
        .calNavBtn:hover {
          background: rgba(11, 43, 31, 0.08);
        }
        .calNavBtn:focus-visible,
        .calTodayBtn:focus-visible,
        .calCloseBtn:focus-visible,
        .calMonthYearSelect:focus-visible {
          outline: 2px solid #d4a017;
          outline-offset: 2px;
        }
        .calDay:hover:not(:disabled) {
          background: rgba(11, 43, 31, 0.08);
        }
        .calDay:focus-visible {
          outline: 2px solid #d4a017;
          outline-offset: 1px;
        }
        .calTodayBtn:hover {
          text-decoration: underline;
        }
        .calCloseBtn:hover {
          background: rgba(11, 43, 31, 0.08);
        }
      `}</style>
    </div>
  );
}

const styles = {
  fieldButton: {
    width: "100%",
    boxSizing: "border-box",
    display: "flex",
    alignItems: "center",
    gap: "8px",
    // Matches the booking form's inputs (BookingForm.module.css .input).
    padding: "13px 14px",
    borderRadius: "10px",
    border: "1.5px solid rgba(213, 170, 76, 0.65)",
    background: "#ffffff",
    cursor: "pointer",
    textAlign: "left",
    font: "inherit",
  },
  fieldText: { fontWeight: 600, fontSize: "15px", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" },
  backdrop: {
    position: "fixed",
    inset: 0,
    background: "rgba(11, 43, 31, 0.55)",
    zIndex: 2000,
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "16px",
  },
  // Bigger than the old popover per feedback ("open the calendar big in
  // the middle") — 300px -> up to 400px, with more generous padding and
  // bigger day cells/type to match.
  modal: {
    width: "min(400px, 100%)",
    maxHeight: "calc(100vh - 32px)",
    overflowY: "auto",
    boxSizing: "border-box",
    background: "#ffffff",
    border: "2px solid #d4a017",
    borderRadius: "18px",
    boxShadow: "0 24px 60px rgba(0,0,0,0.35)",
    padding: "22px",
  },
  header: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "16px" },
  navBtn: {
    width: "40px",
    height: "40px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: "10px",
    border: "none",
    background: "transparent",
    color: "#0b2b1f",
    fontSize: "24px",
    fontWeight: 700,
    cursor: "pointer",
    lineHeight: 1,
  },
  monthYearGroup: { display: "flex", gap: "6px" },
  monthYearSelect: {
    boxSizing: "border-box",
    padding: "8px 6px",
    borderRadius: "8px",
    border: "1px solid rgba(212, 160, 23, 0.5)",
    background: "#ffffff",
    color: "#0b2b1f",
    fontWeight: 800,
    fontSize: "15px",
    cursor: "pointer",
  },
  weekRow: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", marginBottom: "6px" },
  weekday: { textAlign: "center", fontSize: "12px", fontWeight: 700, color: "#8a8372", textTransform: "uppercase" },
  grid: { display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: "4px" },
  dayBtn: {
    width: "100%",
    aspectRatio: "1 / 1",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    border: "none",
    background: "transparent",
    borderRadius: "10px",
    fontSize: "16px",
    fontWeight: 600,
    color: "#12261d",
    cursor: "pointer",
  },
  dayBtnMuted: { color: "#c7c0ae" },
  dayBtnDisabled: { color: "#d8d2c3", cursor: "not-allowed" },
  dayBtnToday: { boxShadow: "inset 0 0 0 2px #d4a017" },
  dayBtnSelected: { background: "#0b3d2e", color: "#ffffff", fontWeight: 800 },
  footer: { display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: "16px" },
  todayBtn: {
    background: "none",
    border: "none",
    color: "#0b3d2e",
    fontWeight: 700,
    fontSize: "13px",
    cursor: "pointer",
    padding: "6px 10px",
    borderRadius: "8px",
  },
  closeBtn: {
    background: "none",
    border: "1px solid rgba(212, 160, 23, 0.5)",
    color: "#8a8372",
    fontWeight: 700,
    fontSize: "13px",
    cursor: "pointer",
    padding: "6px 14px",
    borderRadius: "8px",
  },
};
