"use client";
// "Become a Bull" — mover recruitment, registration, onboarding and
// application-status screens for /mover. The approved-mover dashboard
// itself still lives in app/mover/page.js.
import { useState } from "react";
import Image from "next/image";
import { toast } from "react-hot-toast";
import { supabase } from "@/lib/supabase";
import {
  WEEK_DAYS,
  MOVING_EXPERIENCE_OPTIONS,
  SKILL_OPTIONS,
  US_STATES,
  MIN_PASSWORD_LENGTH,
  formatPhone,
  validateRegistration,
  validateOnboarding,
} from "@/lib/moverApplication";
import styles from "./MoverJoin.module.css";

const STEPS = ["Create account", "Complete profile", "Get approved"];

function StepTrack({ current }) {
  return (
    <ol className={styles.steps} aria-label="Application progress">
      {STEPS.map((label, i) => {
        const state = i < current ? styles.stepDone : i === current ? styles.stepCurrent : "";
        return (
          <li key={label} className={`${styles.step} ${state}`} aria-current={i === current ? "step" : undefined}>
            <span className={styles.stepDot}>{i < current ? "✓" : i + 1}</span>
            <span className={styles.stepLabel}>{label}</span>
          </li>
        );
      })}
    </ol>
  );
}

function Field({ id, label, error, hint, children, className = "" }) {
  return (
    <div className={`${styles.field} ${className}`}>
      <label htmlFor={id} className={styles.label}>{label}</label>
      {children}
      {error ? (
        <p id={`${id}-error`} className={styles.fieldError} role="alert">{error}</p>
      ) : hint ? (
        <p className={styles.hint}>{hint}</p>
      ) : null}
    </div>
  );
}

const inputProps = (id, error) => ({
  id,
  name: id,
  className: `${styles.input} ${error ? styles.inputInvalid : ""}`,
  "aria-invalid": error ? true : undefined,
  "aria-describedby": error ? `${id}-error` : undefined,
});

/* ======================= STAGE 1: REGISTER / LOGIN ======================= */

export function BecomeABullAuth({ onAuthenticated }) {
  const [mode, setMode] = useState("register"); // 'register' | 'login'
  const [form, setForm] = useState({ firstName: "", lastName: "", email: "", phone: "", password: "", confirmPassword: "" });
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const set = (key) => (e) => {
    const v = key === "phone" ? formatPhone(e.target.value) : e.target.value;
    setForm((f) => ({ ...f, [key]: v }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
    if (formError) setFormError("");
  };

  const switchMode = (next) => {
    setMode(next);
    setErrors({});
    setFormError("");
  };

  const register = async (e) => {
    e.preventDefault();
    if (busy) return;
    const { errors: errs, value } = validateRegistration(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setFormError("Please fix the highlighted fields.");
      return;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/mover/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(data.fieldErrors || {});
        setFormError(data.error || "Couldn't create your account. Please try again.");
        setBusy(false);
        return;
      }
      const { error } = await supabase.auth.signInWithPassword({ email: value.email, password: form.password });
      if (error) {
        setFormError("Account created — please log in to continue.");
        switchMode("login");
        setBusy(false);
        return;
      }
      toast.success("Welcome to the herd! Let's finish your profile.");
      await onAuthenticated();
    } catch {
      setFormError("Network error — please check your connection and try again.");
      setBusy(false);
    }
  };

  const login = async (e) => {
    e.preventDefault();
    if (busy) return;
    const errs = {};
    if (!form.email.trim()) errs.email = "Email is required";
    if (!form.password) errs.password = "Password is required";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true);
    const { error } = await supabase.auth.signInWithPassword({ email: form.email.trim().toLowerCase(), password: form.password });
    if (error) {
      setFormError(error.message === "Invalid login credentials" ? "Incorrect email or password." : error.message);
      setBusy(false);
      return;
    }
    await onAuthenticated();
  };

  return (
    <div className={styles.joinLayout}>
      <section className={styles.pitch} aria-labelledby="become-a-bull">
        <p className={styles.kicker}>Join the MoveUrBull crew</p>
        <h1 id="become-a-bull" className={styles.headline}>
          Become a <span className={styles.headlineGold}>Bull.</span>
        </h1>
        <p className={styles.lead}>
          We&apos;re building a crew of strong, reliable, friendly movers. Pick up moves that fit your schedule,
          work alongside a vetted team, and get paid securely for every job you finish.
        </p>
        <ul className={styles.perks}>
          <li><span className={styles.perkIcon} aria-hidden="true">✓</span>Choose the moves that fit your week</li>
          <li><span className={styles.perkIcon} aria-hidden="true">✓</span>Secure payouts through Stripe</li>
          <li><span className={styles.perkIcon} aria-hidden="true">✓</span>Tips go straight to the crew</li>
          <li><span className={styles.perkIcon} aria-hidden="true">✓</span>Every Bull is reviewed and approved</li>
        </ul>
        <div className={styles.pitchBull} aria-hidden="true">
          <Image src="/solobull.png" alt="" width={1132} height={1390} sizes="220px" className={styles.pitchBullImg} />
        </div>
      </section>

      <section className={styles.card} aria-label={mode === "register" ? "Create your mover account" : "Mover log in"}>
        {mode === "register" ? (
          <form onSubmit={register} noValidate>
            <StepTrack current={0} />
            <h2 className={styles.cardTitle}>Create your account</h2>
            <p className={styles.cardSub}>Takes about a minute. You&apos;ll add your experience and availability next.</p>

            {formError && <div className={styles.alertError} role="alert">{formError}</div>}

            <div className={styles.row2}>
              <Field id="firstName" label="First name" error={errors.firstName}>
                <input {...inputProps("firstName", errors.firstName)} autoComplete="given-name" value={form.firstName} onChange={set("firstName")} />
              </Field>
              <Field id="lastName" label="Last name" error={errors.lastName}>
                <input {...inputProps("lastName", errors.lastName)} autoComplete="family-name" value={form.lastName} onChange={set("lastName")} />
              </Field>
            </div>
            <Field id="email" label="Email address" error={errors.email}>
              <input {...inputProps("email", errors.email)} type="email" autoComplete="email" value={form.email} onChange={set("email")} />
            </Field>
            <Field id="phone" label="Phone number" error={errors.phone}>
              <input {...inputProps("phone", errors.phone)} type="tel" autoComplete="tel" inputMode="tel" placeholder="(813) 555-0123" maxLength={14} value={form.phone} onChange={set("phone")} />
            </Field>
            <div className={styles.row2}>
              <Field id="password" label="Password" error={errors.password} hint={`${MIN_PASSWORD_LENGTH}+ characters, with a letter and a number`}>
                <input {...inputProps("password", errors.password)} type="password" autoComplete="new-password" value={form.password} onChange={set("password")} />
              </Field>
              <Field id="confirmPassword" label="Confirm password" error={errors.confirmPassword}>
                <input {...inputProps("confirmPassword", errors.confirmPassword)} type="password" autoComplete="new-password" value={form.confirmPassword} onChange={set("confirmPassword")} />
              </Field>
            </div>

            <button type="submit" className={styles.primaryBtn} disabled={busy}>
              {busy ? "Creating your account…" : "Become a Bull"}
            </button>
            <p className={styles.switchLine}>
              Already a member?{" "}
              <button type="button" className={styles.linkBtn} onClick={() => switchMode("login")}>Log in</button>
            </p>
          </form>
        ) : (
          <form onSubmit={login} noValidate>
            <h2 className={styles.cardTitle}>Welcome back, Bull</h2>
            <p className={styles.cardSub}>Log in to your mover account.</p>

            {formError && <div className={styles.alertError} role="alert">{formError}</div>}

            <Field id="loginEmail" label="Email address" error={errors.email}>
              <input {...inputProps("loginEmail", errors.email)} type="email" autoComplete="email" value={form.email} onChange={set("email")} />
            </Field>
            <Field id="loginPassword" label="Password" error={errors.password}>
              <input {...inputProps("loginPassword", errors.password)} type="password" autoComplete="current-password" value={form.password} onChange={set("password")} />
            </Field>
            <button type="submit" className={styles.primaryBtn} disabled={busy}>
              {busy ? "Logging in…" : "Log in"}
            </button>
            <p className={styles.switchLine}>
              New here?{" "}
              <button type="button" className={styles.linkBtn} onClick={() => switchMode("register")}>Become a Bull</button>
            </p>
          </form>
        )}
      </section>
    </div>
  );
}

/* ======================= STAGE 2: ONBOARDING PROFILE ======================= */

const EMPTY_PROFILE = {
  dateOfBirth: "",
  street: "",
  city: "",
  state: "FL",
  zip: "",
  movingExperience: "",
  workExperience: "",
  availableDays: [],
  hasTransportation: null,
  transportationDetails: "",
  skills: [],
  emergencyName: "",
  emergencyPhone: "",
  hasDriversLicense: null,
  licensesAndId: "",
  certify: false,
};

function YesNo({ id, value, onChange, error }) {
  return (
    <div className={styles.yesNo} role="radiogroup" aria-labelledby={`${id}-label`} data-invalid={error ? "true" : undefined}>
      {[true, false].map((v) => (
        <button
          key={String(v)}
          type="button"
          role="radio"
          aria-checked={value === v}
          className={`${styles.chip} ${value === v ? styles.chipOn : ""}`}
          onClick={() => onChange(v)}
        >
          {v ? "Yes" : "No"}
        </button>
      ))}
    </div>
  );
}

export function MoverOnboarding({ firstName, resubmitting, reviewNote, onSubmitted, onLogout }) {
  const [form, setForm] = useState(EMPTY_PROFILE);
  const [errors, setErrors] = useState({});
  const [formError, setFormError] = useState("");
  const [busy, setBusy] = useState(false);

  const update = (key, v) => {
    setForm((f) => ({ ...f, [key]: v }));
    if (errors[key]) setErrors((er) => ({ ...er, [key]: undefined }));
    if (formError) setFormError("");
  };
  const set = (key) => (e) => update(key, e.target.value);
  const toggleIn = (key, item) =>
    update(key, form[key].includes(item) ? form[key].filter((x) => x !== item) : [...form[key], item]);

  const submit = async (e) => {
    e.preventDefault();
    if (busy) return;
    const { errors: errs } = validateOnboarding(form);
    setErrors(errs);
    if (Object.keys(errs).length) {
      setFormError("A few things still need your attention — see the highlighted fields.");
      const first = document.querySelector('[aria-invalid="true"], [data-invalid="true"]');
      first?.scrollIntoView({ behavior: "smooth", block: "center" });
      return;
    }
    setBusy(true);
    try {
      const { data } = await supabase.auth.getSession();
      const token = data?.session?.access_token;
      const res = await fetch("/api/mover/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${token || ""}` },
        body: JSON.stringify(form),
      });
      const body = await res.json().catch(() => ({}));
      if (!res.ok) {
        setErrors(body.fieldErrors || {});
        setFormError(body.error || "Couldn't submit your application. Please try again.");
        setBusy(false);
        return;
      }
      toast.success("Application submitted!");
      await onSubmitted();
    } catch {
      setFormError("Network error — please check your connection and try again.");
      setBusy(false);
    }
  };

  const maxDob = new Date();
  maxDob.setFullYear(maxDob.getFullYear() - 18);
  const maxDobStr = maxDob.toISOString().slice(0, 10);

  return (
    <div className={styles.onboardWrap}>
      <div className={styles.onboardHead}>
        <p className={styles.kicker}>Almost there{firstName ? `, ${firstName}` : ""}</p>
        <h1 className={styles.headlineSm}>Complete your <span className={styles.headlineGold}>Bull profile.</span></h1>
        <p className={styles.leadSm}>This helps us match you with the right moves. It&apos;s reviewed by our team before your dashboard unlocks.</p>
      </div>

      <form className={styles.cardWide} onSubmit={submit} noValidate>
        <StepTrack current={1} />
        {resubmitting && (
          <div className={styles.alertInfo}>
            Your previous application wasn&apos;t approved{reviewNote ? `: “${reviewNote}”` : "."} You can update your details and resubmit below.
          </div>
        )}
        {formError && <div className={styles.alertError} role="alert">{formError}</div>}

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>About you</legend>
          <div className={styles.row2}>
            <Field id="dateOfBirth" label="Date of birth" error={errors.dateOfBirth} hint="You must be 18 or older">
              <input {...inputProps("dateOfBirth", errors.dateOfBirth)} type="date" max={maxDobStr} autoComplete="bday" value={form.dateOfBirth} onChange={set("dateOfBirth")} />
            </Field>
            <div />
          </div>
          <Field id="street" label="Home address" error={errors.street}>
            <input {...inputProps("street", errors.street)} autoComplete="street-address" placeholder="Street address" value={form.street} onChange={set("street")} />
          </Field>
          <div className={styles.row3}>
            <Field id="city" label="City" error={errors.city}>
              <input {...inputProps("city", errors.city)} autoComplete="address-level2" value={form.city} onChange={set("city")} />
            </Field>
            <Field id="state" label="State" error={errors.state}>
              <select {...inputProps("state", errors.state)} autoComplete="address-level1" value={form.state} onChange={set("state")}>
                {US_STATES.map((s) => <option key={s} value={s}>{s}</option>)}
              </select>
            </Field>
            <Field id="zip" label="ZIP code" error={errors.zip}>
              <input {...inputProps("zip", errors.zip)} autoComplete="postal-code" inputMode="numeric" maxLength={10} value={form.zip} onChange={set("zip")} />
            </Field>
          </div>
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Experience</legend>
          <Field id="movingExperience" label="Moving experience" error={errors.movingExperience}>
            <select {...inputProps("movingExperience", errors.movingExperience)} value={form.movingExperience} onChange={set("movingExperience")}>
              <option value="">Select…</option>
              {MOVING_EXPERIENCE_OPTIONS.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
            </select>
          </Field>
          <Field id="workExperience" label="Previous work experience" error={errors.workExperience} hint="Recent jobs, roles and anything physical or customer-facing">
            <textarea {...inputProps("workExperience", errors.workExperience)} rows={4} maxLength={2000} value={form.workExperience} onChange={set("workExperience")} />
          </Field>
          <div className={styles.field}>
            <span className={styles.label} id="skills-label">Moving-related skills</span>
            <div className={styles.chips} role="group" aria-labelledby="skills-label" data-invalid={errors.skills ? "true" : undefined}>
              {SKILL_OPTIONS.map((s) => (
                <button key={s} type="button" aria-pressed={form.skills.includes(s)} className={`${styles.chip} ${form.skills.includes(s) ? styles.chipOn : ""}`} onClick={() => toggleIn("skills", s)}>
                  {s}
                </button>
              ))}
            </div>
            {errors.skills && <p className={styles.fieldError} role="alert">{errors.skills}</p>}
          </div>
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Availability &amp; transportation</legend>
          <div className={styles.field}>
            <span className={styles.label} id="days-label">Days you can work</span>
            <div className={styles.chips} role="group" aria-labelledby="days-label" data-invalid={errors.availableDays ? "true" : undefined}>
              {WEEK_DAYS.map((d) => (
                <button key={d} type="button" aria-pressed={form.availableDays.includes(d)} className={`${styles.chip} ${styles.dayChip} ${form.availableDays.includes(d) ? styles.chipOn : ""}`} onClick={() => toggleIn("availableDays", d)}>
                  {d}
                </button>
              ))}
            </div>
            {errors.availableDays && <p className={styles.fieldError} role="alert">{errors.availableDays}</p>}
          </div>
          <div className={styles.field}>
            <span className={styles.label} id="hasTransportation-label">Do you have reliable transportation to job sites?</span>
            <YesNo id="hasTransportation" value={form.hasTransportation} onChange={(v) => update("hasTransportation", v)} error={errors.hasTransportation} />
            {errors.hasTransportation && <p className={styles.fieldError} role="alert">{errors.hasTransportation}</p>}
          </div>
          <Field id="transportationDetails" label="Transportation details (optional)" hint="e.g. own car, pickup truck, public transit">
            <input {...inputProps("transportationDetails")} maxLength={200} value={form.transportationDetails} onChange={set("transportationDetails")} />
          </Field>
        </fieldset>

        <fieldset className={styles.section}>
          <legend className={styles.sectionTitle}>Safety, licenses &amp; ID</legend>
          <div className={styles.row2}>
            <Field id="emergencyName" label="Emergency contact name" error={errors.emergencyName}>
              <input {...inputProps("emergencyName", errors.emergencyName)} value={form.emergencyName} onChange={set("emergencyName")} />
            </Field>
            <Field id="emergencyPhone" label="Emergency contact phone" error={errors.emergencyPhone}>
              <input {...inputProps("emergencyPhone", errors.emergencyPhone)} type="tel" inputMode="tel" placeholder="(813) 555-0123" maxLength={14} value={form.emergencyPhone} onChange={(e) => update("emergencyPhone", formatPhone(e.target.value))} />
            </Field>
          </div>
          <div className={styles.field}>
            <span className={styles.label} id="hasDriversLicense-label">Do you have a valid driver&apos;s license?</span>
            <YesNo id="hasDriversLicense" value={form.hasDriversLicense} onChange={(v) => update("hasDriversLicense", v)} error={errors.hasDriversLicense} />
            {errors.hasDriversLicense && <p className={styles.fieldError} role="alert">{errors.hasDriversLicense}</p>}
          </div>
          <Field id="licensesAndId" label="Other licenses, certifications or ID (optional)" error={errors.licensesAndId} hint="e.g. CDL, forklift certification, state ID. Please don't enter ID numbers — we'll verify documents during review.">
            <textarea {...inputProps("licensesAndId", errors.licensesAndId)} rows={2} maxLength={500} value={form.licensesAndId} onChange={set("licensesAndId")} />
          </Field>
          <label className={`${styles.certify} ${errors.certify ? styles.certifyInvalid : ""}`}>
            <input type="checkbox" checked={form.certify} onChange={(e) => update("certify", e.target.checked)} aria-invalid={errors.certify ? true : undefined} />
            <span>I confirm this information is accurate and understand MoveUrBull reviews every application before approval.</span>
          </label>
          {errors.certify && <p className={styles.fieldError} role="alert">{errors.certify}</p>}
        </fieldset>

        <div className={styles.formActions}>
          <button type="button" className={styles.ghostBtn} onClick={onLogout}>Log out</button>
          <button type="submit" className={styles.primaryBtn} disabled={busy}>
            {busy ? "Submitting…" : "Submit application"}
          </button>
        </div>
      </form>
    </div>
  );
}

/* ======================= STAGE 3: STATUS ======================= */

export function ApplicationStatusScreen({ status, firstName, reviewNote, onResubmit, onLogout }) {
  const rejected = status === "rejected";
  return (
    <div className={styles.statusWrap}>
      <div className={styles.cardStatus}>
        <StepTrack current={2} />
        <div className={`${styles.statusBadge} ${rejected ? styles.statusRejected : styles.statusPending}`}>
          {rejected ? "Not approved" : "Pending approval"}
        </div>
        {rejected ? (
          <>
            <h1 className={styles.cardTitle}>Thanks for applying{firstName ? `, ${firstName}` : ""}.</h1>
            <p className={styles.statusText}>
              Unfortunately your application wasn&apos;t approved this time.
              {reviewNote ? <> Our team noted: <strong>“{reviewNote}”</strong></> : null}
            </p>
            <p className={styles.statusText}>You can update your profile and resubmit, or reach us at (813) 608-0788.</p>
            <div className={styles.formActions}>
              <button type="button" className={styles.ghostBtn} onClick={onLogout}>Log out</button>
              <button type="button" className={styles.primaryBtn} onClick={onResubmit}>Update &amp; resubmit</button>
            </div>
          </>
        ) : (
          <>
            <h1 className={styles.cardTitle}>You&apos;re in the chute{firstName ? `, ${firstName}` : ""}!</h1>
            <p className={styles.statusText}>
              Your application has been submitted and is waiting for review by the MoveUrBull team.
              Once you&apos;re approved, this page unlocks your mover dashboard automatically — just log back in.
            </p>
            <p className={styles.statusText}>Questions? Call (813) 608-0788 or email Moveurbull@gmail.com.</p>
            <div className={styles.formActions}>
              <button type="button" className={styles.ghostBtn} onClick={onLogout}>Log out</button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export function SetupRequiredScreen({ onLogout }) {
  return (
    <div className={styles.statusWrap}>
      <div className={styles.cardStatus}>
        <h1 className={styles.cardTitle}>We couldn&apos;t find your mover profile</h1>
        <p className={styles.statusText}>Your login worked, but there&apos;s no mover profile attached to it. Please contact MoveUrBull at (813) 608-0788.</p>
        <div className={styles.formActions}>
          <button type="button" className={styles.ghostBtn} onClick={onLogout}>Log out</button>
        </div>
      </div>
    </div>
  );
}
