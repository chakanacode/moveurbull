"use client";
import { useState, useEffect } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import Script from "next/script";
import Autocomplete from "react-google-autocomplete";
import DatePickerCalendar from "./DatePickerCalendar";
import { CUSTOMER_RATE, MIN_BILLED_MINUTES, BILLING_INCREMENT_MINUTES, estimateCents } from '@/lib/pricing';
import { supabase } from '@/lib/supabase';
import { PHOTO_BUCKET } from '@/lib/movePhotos';
import MovePhotosField from './MovePhotosField';
import styles from './BookingForm.module.css';

// Public browser key for Google Maps address suggestions. NEXT_PUBLIC_ vars
// are baked in at build time: if it's missing in Vercel, this is undefined
// and the form uses plain address boxes (see mapsFailed below).
const GOOGLE_MAPS_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY;

// Booking "station" layout (desktop): mascots stand on one continuous
// gold platform on either side of the cream
// configuration panel (movers, hours, live estimate) resting on it between
// them; the customer details panel hangs under the full width of the
// platform.
// Phones stack: configuration → bulls on the platform → details.
// All booking state, pricing, validation, photo upload and submission
// logic below is unchanged from the previous single-card form; only the
// layout/visuals moved.

// Mascot artwork. `pad` = transparent space under the hooves as a fraction
// of the image height (measured from the PNGs' alpha), so the CSS can drop
// each image by exactly that much and its hooves land on the platform.
// Both images natively face right (inward from the LEFT side); the right
// side mirrors its artwork so both face the booking panel.
const BULL_ART = {
  solo: { src: "/movers-solo.png", alt: "One mover with a hand truck", width: 1132, height: 1390, pad: 0.0475 },
  duo: { src: "/movers-duo.png", alt: "Two movers carrying a couch", width: 1217, height: 1293, pad: 0.0209 },
};

// The bulls on the platform match the crew size: 1 = one solo bull,
// 2 = a solo bull on each side, 3 = solo + the couch duo, 4 = a duo on
// each side. Before a crew size is picked the platform is empty (the side
// columns keep their width, so nothing shifts when the bulls arrive).
const CREW_ART = {
  1: { left: "solo", right: null },
  2: { left: "solo", right: "solo" },
  3: { left: "solo", right: "duo" },
  4: { left: "duo", right: "duo" },
};
const IDLE_CREW = { left: null, right: null };

const useCountUp = (value, duration = 300) => {
  const [display, setDisplay] = useState(value);
  useEffect(() => {
    let start = display;
    let end = value;
    let startTime = null;
    const animate = (time) => {
      if (!startTime) startTime = time;
      const progress = Math.min((time - startTime) / duration, 1);
      const current = Math.floor(start + (end - start) * progress);
      setDisplay(current);
      if (progress < 1) requestAnimationFrame(animate);
    };
    requestAnimationFrame(animate);
  }, [value]);
  return display;
};

// Hours options — whole-hour stops, 2hr minimum, 5hr max. HOUR_OPTIONS
// drives the selector, so options and highlight math can't drift apart.
const MIN_HOURS = 2;
const MAX_HOURS = 5;
const HOUR_OPTIONS = [2, 3, 4, 5];
const MOVER_OPTIONS = [1, 2, 3, 4];

const formatDuration = (hours) => `${hours} Hour${hours !== 1 ? "s" : ""}`;

// Position of the sliding highlight in a 4-option selector (4px inner
// padding on each side, 4 equal cells — see .selector/.thumb).
const thumbLeft = (index) => `calc(4px + ${index} * (100% - 8px) / 4)`;

// initialMovers/initialHours let a caller (the homepage's pricing
// estimator) hand off its selections so this form opens already showing
// the same crew size/duration/price the visitor picked, instead of
// resetting to blank. Both default to the form's original standalone
// behavior (no movers selected, hours at the 2hr minimum) when omitted, so
// every other call site (app/book/page.js, the homepage's own inline
// "book" tab when opened without a prior estimate) is unaffected.
export default function BookingForm({ onSuccess, initialMovers = null, initialHours = MIN_HOURS }) {
  const reduceMotion = useReducedMotion();
  const [movers, setMovers] = useState(initialMovers);
  // Hours always has a real value (starts at the 2hr minimum).
  const [hours, setHours] = useState(initialHours);
  const [submitting, setSubmitting] = useState(false);
  const [photos, setPhotos] = useState([]);
  const [submitStage, setSubmitStage] = useState("");
  const [showAddress2, setShowAddress2] = useState(false);

  // Address suggestions come from Google Maps. If Google can't be used (key
  // missing from the build, or Google rejects it: invalid key, billing,
  // referrer, ...), Google disables the address box and fills it with "!"
  // icons, which blocks booking. So fall back to plain text boxes: people
  // can always type an address and book, just without suggestions.
  const [mapsFailed, setMapsFailed] = useState(!GOOGLE_MAPS_KEY);
  useEffect(() => {
    if (!GOOGLE_MAPS_KEY) return undefined;
    const previous = window.gm_authFailure;
    // Google calls this global when it rejects the key.
    window.gm_authFailure = () => {
      console.error("Google Maps rejected the API key; using plain address boxes.");
      setMapsFailed(true);
      if (typeof previous === "function") previous();
    };
    return () => { window.gm_authFailure = previous; };
  }, []);
  const [form, setForm] = useState({
    firstName: "", lastName: "", phone: "", email: "",
    address: "", address2: "", date: "", time: "", notes: ""
  });
  // Three separate selects (hour/minute/AM-PM). Kept apart from `form`
  // since they're UI pieces, not the stored value; `form.time` (24-hour
  // "HH:MM:SS" for Supabase/bookMove) is derived from all three whenever
  // any one changes. Minute/AM-PM default to real values (00/AM) so
  // picking just an hour is already a complete, valid time.
  const [timeHour, setTimeHour] = useState("");
  const [timeMinute, setTimeMinute] = useState("00");
  const [timeAmPm, setTimeAmPm] = useState("AM");

  const pricePerHour = CUSTOMER_RATE;
  // Same integer-cents estimate /api/book stores (lib/pricing.js).
  const totalCents = estimateCents(movers || 0, hours);
  const total = totalCents / 100;
  const animatedCents = useCountUp(totalCents);
  const formattedTotal = (animatedCents / 100).toFixed(2);

  const formatPhone = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 10);
    if (digits.length < 4) return digits;
    if (digits.length < 7) return `(${digits.slice(0, 3)}) ${digits.slice(3)}`;
    return `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`;
  };

  // Combines the 3 time-picker pieces into the 24-hour "HH:MM:SS" string
  // form.time has always stored — called from all 3 selects' onChange with
  // the NEW value for whichever one just changed plus the other two's
  // current state. Blank hour means "incomplete" and clears form.time.
  const applyTime = (hour12, minute, ampm) => {
    if (!hour12) {
      setForm((f) => ({ ...f, time: "" }));
      return;
    }
    let h = Number(hour12);
    if (ampm === "AM") { if (h === 12) h = 0; } else if (h !== 12) { h += 12; }
    setForm((f) => ({ ...f, time: `${String(h).padStart(2, "0")}:${minute}:00` }));
  };

  const bookMove = async () => {
    if (!form.firstName || !form.lastName || !form.phone || !form.email || !form.address || !form.date || !form.time) {
      alert("Please fill in all required fields.");
      return;
    }

    if (submitting) return;
    setSubmitting(true);
    try {
      // Booking is created server-side (validation, pricing, booking
      // reference, confirmation email) — see app/api/book/route.js.
      // Photos first: get one-time upload links, upload each file straight
      // to the private bucket, then send their paths with the booking.
      let photoPaths = [];
      if (photos.length > 0) {
        setSubmitStage(`Uploading ${photos.length} photo${photos.length === 1 ? "" : "s"}…`);
        const prep = await fetch('/api/book/photos', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ files: photos.map((f) => ({ type: f.type, size: f.size })) }),
        });
        const prepData = await prep.json().catch(() => ({}));
        if (!prep.ok) {
          alert(prepData.error || "Couldn't upload your photos. Please try again.");
          setSubmitting(false);
          setSubmitStage("");
          return;
        }
        for (let i = 0; i < prepData.uploads.length; i++) {
          const { path, token } = prepData.uploads[i];
          const { error: upErr } = await supabase.storage
            .from(PHOTO_BUCKET)
            .uploadToSignedUrl(path, token, photos[i], { contentType: photos[i].type });
          if (upErr) {
            alert(`Photo ${i + 1} didn't upload. Please try again, or remove it to book without it.`);
            setSubmitting(false);
            setSubmitStage("");
            return;
          }
          photoPaths.push(path);
        }
      }
      setSubmitStage("Booking…");

      const res = await fetch('/api/book', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, movers, hours, photoPaths }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok || !result.success) {
        const firstField = result.fieldErrors && Object.values(result.fieldErrors)[0];
        alert(firstField || result.error || "There was an error booking your move. Please try again.");
        setSubmitting(false);
        setSubmitStage("");
        return;
      }

      const timeLabel = `${timeHour}:${timeMinute} ${timeAmPm}`;
      onSuccess({ form, movers, hours, hoursLabel: formatDuration(hours), total, timeLabel, bookingRef: result.bookingRef });

    } catch (error) {
      console.error("Booking request failed:", error);
      alert("There was an error booking your move. Please check your connection and try again.");
      setSubmitting(false);
      setSubmitStage("");
    }
  };

  const crew = movers === null ? IDLE_CREW : CREW_ART[movers] || IDLE_CREW;

  // One slot on each side of the station; its artwork follows the crew
  // size. The outer motion layer swaps artwork (fade/rise in, fade out)
  // when that side changes; the inner layer gives a small hop whenever the
  // mover count changes. Framer only transforms these wrappers, so the
  // image's own CSS transform (hoof offset + mirror) is never overwritten.
  const renderBull = (side) => {
    const type = crew[side];
    const art = type && BULL_ART[type];
    return (
      <div className={`${styles.slot} ${side === "left" ? styles.slotLeft : styles.slotRight}`}>
        <AnimatePresence initial={false} mode="popLayout">
          {art && (
            <motion.div
              key={type}
              className={styles.bullMotion}
              initial={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              exit={reduceMotion ? { opacity: 0 } : { opacity: 0, y: 12 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
            >
              <motion.div
                key={movers ?? 0}
                className={styles.bullMotion}
                initial={false}
                animate={reduceMotion || movers === null ? { y: 0 } : { y: [0, -10, 0] }}
                transition={{ duration: 0.45, ease: "easeOut", delay: side === "right" ? 0.06 : 0 }}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={art.src}
                  alt={art.alt}
                  width={art.width}
                  height={art.height}
                  className={styles.bull}
                  style={{ "--pad": art.pad, "--flip": side === "right" ? -1 : 1 }}
                  draggable={false}
                />
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    );
  };

  return (
    <div className={styles.root}>
      {/* Loaded once here, shared by both <Autocomplete> instances below (via
          the apiKey-less form, which skips their own script load) — each
          instance loading its own script independently raced and caused
          Google to report a duplicate-load error for one of them. */}
      {GOOGLE_MAPS_KEY && !mapsFailed && (
        <Script
          id="google-maps-script"
          src={`https://maps.googleapis.com/maps/api/js?libraries=places&key=${GOOGLE_MAPS_KEY}`}
          strategy="afterInteractive"
        />
      )}

      {/* Station: bull | configuration panel | bull, all standing on one
          gold platform; details continue under the platform. */}
      <div className={styles.station}>
      {renderBull("left")}

      {/* ===== Configuration panel (rests on the platform) ===== */}
      <section className={`${styles.panelTop} ${styles.config}`} aria-label="Choose your crew">
        <div className={styles.group}>
          <h3 className={styles.groupLabel}># of Movers</h3>
          <p className={styles.groupHelp}>Choose your movers</p>
          <div className={styles.selector} role="group" aria-label="Number of movers">
            {movers !== null && (
              <motion.div layoutId="selectorMover" className={styles.thumb} style={{ left: thumbLeft(movers - 1) }} />
            )}
            {MOVER_OPTIONS.map((num) => (
              <button
                key={num}
                type="button"
                onClick={() => setMovers(num)}
                className={`${styles.option} ${movers === num ? styles.optionActive : ""}`}
                aria-pressed={movers === num}
              >
                {num}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.group}>
          <h3 className={styles.groupLabel}>Estimated Hours</h3>
          <p className={styles.groupHelp}>Choose estimated duration</p>
          <div className={styles.selector} role="group" aria-label="Estimated hours">
            <motion.div layoutId="selectorHours" className={styles.thumb} style={{ left: thumbLeft(hours - MIN_HOURS) }} />
            {HOUR_OPTIONS.map((h) => (
              <button
                key={h}
                type="button"
                onClick={() => setHours(h)}
                className={`${styles.option} ${hours === h ? styles.optionActive : ""}`}
                aria-pressed={hours === h}
              >
                {h}
              </button>
            ))}
          </div>
        </div>

        <div className={styles.estimate}>
          <p className={styles.estimateLabel}>Estimated total</p>
          {movers !== null ? (
            <>
              <p className={styles.estimateAmount}>${formattedTotal}</p>
              <p className={styles.estimateFormula}>
                <strong>{movers}</strong> {movers === 1 ? "Mover" : "Movers"} × <strong>{formatDuration(hours)}</strong> × ${pricePerHour}/hr
              </p>
            </>
          ) : (
            <>
              <p className={`${styles.estimateAmount} ${styles.estimateAmountEmpty}`}>$0.00</p>
              <p className={styles.estimateFormula}>Choose your movers to see your estimate.</p>
            </>
          )}
        </div>

        {/* One centred pricing line under the selectors + estimate (values
            from lib/pricing, the same rules the final bill uses). */}
        <p className={styles.configNote}>
          <span>${pricePerHour} per mover, per hour</span>
          <span className={styles.noteDot} aria-hidden="true">·</span>
          <span>{MIN_BILLED_MINUTES / 60}-hour minimum</span>
          <span className={styles.noteDot} aria-hidden="true">·</span>
          <span>Additional time rounded up to {BILLING_INCREMENT_MINUTES}-minute increments.</span>
        </p>
      </section>

      {renderBull("right")}

      {/* One continuous gold platform under both bulls and the panel. */}
      <div className={styles.beam} aria-hidden="true" />

      {/* ===== Bottom: customer details (after a crew size is chosen) ===== */}
      {movers !== null ? (
        <section className={styles.panelBottom} aria-label="Your details">
          <div className={styles.grid}>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>First name</span>
              <input placeholder="First Name" className={styles.input} autoComplete="given-name" onChange={(e)=>setForm({...form, firstName:e.target.value})} />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Last name</span>
              <input placeholder="Last Name" className={styles.input} autoComplete="family-name" onChange={(e)=>setForm({...form, lastName:e.target.value})} />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Phone</span>
              <input placeholder="Phone" className={styles.input} type="tel" autoComplete="tel" value={form.phone} onChange={(e) => setForm({ ...form, phone: formatPhone(e.target.value) })} />
            </label>
            <label className={styles.field}>
              <span className={styles.fieldLabel}>Email</span>
              <input placeholder="Email" className={styles.input} type="email" autoComplete="email" onChange={(e)=>setForm({...form, email:e.target.value})} />
            </label>

            <div className={`${styles.field} ${styles.full} ${styles.addrField}`}>
              <span className={styles.fieldLabel}>Moving address</span>
              <div className={styles.addressRow}>
                {mapsFailed ? (
                  <input
                    placeholder="Address" className={styles.input} autoComplete="street-address"
                    value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                ) : (
                  <Autocomplete
                    onPlaceSelected={(place) => { if (place?.formatted_address) setForm({ ...form, address: place.formatted_address }); }}
                    options={{ types: ["address"], componentRestrictions: { country: "us" } }}
                    placeholder="Address" className={styles.input} defaultValue={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                  />
                )}
                <button
                  type="button"
                  className={styles.addBtn}
                  onClick={() => setShowAddress2(!showAddress2)}
                  title={showAddress2 ? "Remove additional address" : "Add additional address"}
                  aria-label={showAddress2 ? "Remove additional address" : "Add additional address"}
                >
                  {showAddress2 ? "−" : "+"}
                </button>
              </div>
            </div>

            {showAddress2 && (
              <div className={`${styles.field} ${styles.full} ${styles.addrField}`}>
                <span className={styles.fieldLabel}>Second location (optional)</span>
                {mapsFailed ? (
                  <input
                    placeholder="Second Location (optional)" className={styles.input} autoComplete="off"
                    value={form.address2} onChange={(e) => setForm({ ...form, address2: e.target.value })}
                  />
                ) : (
                  <Autocomplete
                    onPlaceSelected={(place) => { if (place?.formatted_address) setForm({ ...form, address2: place.formatted_address }); }}
                    options={{ types: ["address"], componentRestrictions: { country: "us" } }}
                    placeholder="Second Location (optional)" className={styles.input} defaultValue={form.address2}
                    onChange={(e) => setForm({ ...form, address2: e.target.value })}
                  />
                )}
              </div>
            )}

            {/* Custom calendar popover; form.date keeps the "yyyy-MM-dd"
                string shape bookMove/Supabase expect. */}
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Moving date</span>
              <DatePickerCalendar value={form.date} onChange={(date) => setForm((f) => ({ ...f, date }))} />
            </div>

            {/* Hour / minute / AM-PM; applyTime combines them into
                form.time on every change. */}
            <div className={styles.field}>
              <span className={styles.fieldLabel}>Arrival time</span>
              <div className={styles.timeGroup} role="group" aria-label="Select time">
                <select
                  className={styles.timeSelect}
                  value={timeHour}
                  onChange={(e) => { setTimeHour(e.target.value); applyTime(e.target.value, timeMinute, timeAmPm); }}
                  aria-label="Hour"
                >
                  <option value="">Hr</option>
                  {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
                <select
                  className={styles.timeSelect}
                  value={timeMinute}
                  onChange={(e) => { setTimeMinute(e.target.value); applyTime(timeHour, e.target.value, timeAmPm); }}
                  aria-label="Minute"
                >
                  <option value="00">00</option>
                  <option value="30">30</option>
                </select>
                <select
                  className={styles.timeSelect}
                  value={timeAmPm}
                  onChange={(e) => { setTimeAmPm(e.target.value); applyTime(timeHour, timeMinute, e.target.value); }}
                  aria-label="AM or PM"
                >
                  <option value="AM">AM</option>
                  <option value="PM">PM</option>
                </select>
              </div>
            </div>

            <MovePhotosField
              notes={form.notes}
              onNotesChange={(notes) => setForm((f) => ({ ...f, notes }))}
              files={photos}
              onFilesChange={setPhotos}
              disabled={submitting}
            />

            <button
              type="button"
              onClick={bookMove}
              disabled={submitting}
              className={`${styles.confirm} ${styles.full}`}
            >
              {submitting
                ? (submitStage || "Booking…")
                : <>Confirm Booking<span className={styles.confirmPrice}>— ${formattedTotal}</span></>}
            </button>
          </div>
        </section>
      ) : (
        <p className={`${styles.panelBottom} ${styles.prompt}`}>
          Choose your number of movers above to add your details and book.
        </p>
      )}
      </div>
    </div>
  );
}
