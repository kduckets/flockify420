"use client";

import { useEffect, useState } from "react";
import { signInWithEmailAndPassword, sendPasswordResetEmail } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useAuth } from "@/context/AuthContext";

function messageFor(err: unknown): string {
  const code = typeof err === "object" && err !== null && "code" in err ? (err as { code: string }).code : "";
  if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") return "Invalid email or password.";
  if (code === "auth/too-many-requests") return "Too many attempts. Try again later.";
  if (code === "auth/invalid-email" || code === "auth/missing-email") return "Enter a valid email address.";
  return "That didn't work. Try again.";
}

export function Login({ onDone }: { onDone: () => void }) {
  const { user } = useAuth();
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [error, setError]       = useState("");
  const [sent, setSent]         = useState(false);
  const [busy, setBusy]         = useState(false);

  useEffect(() => { if (user) onDone(); }, [user, onDone]);

  async function login(e: React.FormEvent) {
    e.preventDefault();
    setError(""); setSent(false); setBusy(true);
    try { await signInWithEmailAndPassword(auth, email, password); }
    catch (err) { setError(messageFor(err)); setBusy(false); }
  }

  async function reset() {
    setError(""); setSent(false);
    try { await sendPasswordResetEmail(auth, email); setSent(true); }
    catch (err) { setError(messageFor(err)); }
  }

  return (
    <div className="login">
      <h2>Welcome to Flockify</h2>
      <div className="auth-forms">
        <form onSubmit={login}>
          {error && <p className="danger" role="alert">{error}</p>}
          <input type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="Email" aria-label="Email" autoComplete="email" required />
          <input type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Password" aria-label="Password" autoComplete="current-password" required />
          <button className="login-btn" disabled={busy}>{busy ? "Please hold.." : "Log in"}</button>
        </form>
        <p><small>Forgot your password? Enter your email above and click the button below</small></p>
        <button className="reset-btn" onClick={reset}>Send password reset email</button>
        {sent && <p className="danger" role="status">Check yo email!</p>}
      </div>
    </div>
  );
}
