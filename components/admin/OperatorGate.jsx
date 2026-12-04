"use client";
// Operator-only gate for /admin. Shows a sign-in form until a Supabase user
// with a row in public.staff is signed in. This is the friendly front door;
// the real protection is the database's row-level security + the server
// routes' getStaffUser() checks.
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import styles from "./OperatorGate.module.css";

export default function OperatorGate({ children }) {
  const [state, setState] = useState("checking"); // checking | signedOut | notStaff | ok
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const check = async () => {
    const { data } = await supabase.auth.getSession();
    const user = data?.session?.user;
    if (!user) {
      setState("signedOut");
      return;
    }
    const { data: staff } = await supabase.from("staff").select("user_id").eq("user_id", user.id).maybeSingle();
    setState(staff ? "ok" : "notStaff");
  };

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    check();
    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === "SIGNED_OUT") setState("signedOut");
    });
    return () => sub?.subscription?.unsubscribe();
  }, []);

  const signIn = async (e) => {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    const { error: err } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (err) {
      setError(err.message === "Invalid login credentials" ? "Incorrect email or password." : err.message);
      setBusy(false);
      return;
    }
    setPassword("");
    await check();
    setBusy(false);
  };

  const signOut = async () => {
    await supabase.auth.signOut();
    setState("signedOut");
  };

  if (state === "ok") {
    return (
      <>
        <button type="button" className={styles.signOut} onClick={signOut}>Sign out</button>
        {children}
      </>
    );
  }

  return (
    <div className={styles.page}>
      <div className={styles.card}>
        <p className={styles.kicker}>MoveUrBull</p>
        <h1 className={styles.title}>Operator sign-in</h1>
        {state === "checking" && <p className={styles.muted}>Checking your session…</p>}
        {state === "notStaff" && (
          <>
            <p className={styles.error}>This account isn&apos;t an operator account.</p>
            <button type="button" className={styles.secondary} onClick={signOut}>Sign out and use another account</button>
          </>
        )}
        {state === "signedOut" && (
          <form onSubmit={signIn} noValidate>
            {error && <p className={styles.error} role="alert">{error}</p>}
            <label className={styles.label} htmlFor="op-email">Email</label>
            <input id="op-email" type="email" autoComplete="username" className={styles.input} value={email} onChange={(e) => setEmail(e.target.value)} />
            <label className={styles.label} htmlFor="op-password">Password</label>
            <input id="op-password" type="password" autoComplete="current-password" className={styles.input} value={password} onChange={(e) => setPassword(e.target.value)} />
            <button type="submit" className={styles.primary} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          </form>
        )}
      </div>
    </div>
  );
}
