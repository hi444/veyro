"use client";
import { useEffect, useRef, useState } from "react";
import { DEFAULT_REWARDS, INDUSTRIES, TRIAL_DAYS, PRICE_PER_MONTH } from "@/lib/shared";

type Design = { name?: string; industry?: string; color?: string; logo?: string | null; stampsRequired?: number; reward?: string };

/* Maps the landing page's business types to the app's list. */
function toIndustry(kind?: string) {
  if (!kind) return undefined;
  if ((INDUSTRIES as readonly string[]).includes(kind)) return kind;
  return undefined;
}

export function AuthFlow({ mode }: { mode: "signup" | "login" }) {
  const [step, setStep] = useState<"form" | "code">("form");
  const [shopName, setShopName] = useState("");
  const [industry, setIndustry] = useState<string>("Barbershop");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [devCode, setDevCode] = useState<string | null>(null);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const design = useRef<Design>({});
  const codeRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (mode !== "signup") return;
    try {
      const raw = localStorage.getItem("veyro:design");
      if (!raw) return;
      const d = JSON.parse(raw) as Design;
      design.current = d;
      if (d.name) setShopName(d.name);
      const ind = toIndustry(d.industry);
      if (ind) setIndustry(ind);
    } catch {}
  }, [mode]);

  useEffect(() => {
    if (step === "code") codeRef.current?.focus();
  }, [step]);

  async function start(e?: React.FormEvent) {
    e?.preventDefault();
    setErr("");
    if (mode === "signup" && !shopName.trim()) return setErr("Please add your shop's name.");
    if (!email.trim()) return setErr("Please add your email.");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/start", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          mode,
          email,
          shopName,
          industry,
          design: { ...design.current, reward: design.current.reward || DEFAULT_REWARDS[industry] },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Something went wrong.");
        return;
      }
      setDevCode(data.devCode ?? null);
      setStep("code");
    } catch {
      setErr("Couldn't reach Veyro. Check your connection.");
    } finally {
      setBusy(false);
    }
  }

  async function verify(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (code.replace(/\D/g, "").length !== 6) return setErr("The code has 6 digits.");
    setBusy(true);
    try {
      const res = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErr(data.error || "Something went wrong.");
        setBusy(false);
        return;
      }
      try {
        localStorage.removeItem("veyro:design");
      } catch {}
      location.href = data.redirect;
    } catch {
      setErr("Couldn't reach Veyro. Check your connection.");
      setBusy(false);
    }
  }

  if (step === "code")
    return (
      <form className="box" onSubmit={verify} noValidate>
        <div className="head">
          <h1>Check your email</h1>
          <p className="soft">
            We sent a 6-digit code to <b style={{ color: "#fff" }}>{email}</b>. It expires in 10 minutes.
          </p>
        </div>
        {devCode && (
          <p className="devnote">
            Test mode: email sending isn&apos;t set up yet, so here&apos;s your code: <b>{devCode}</b>
          </p>
        )}
        <div className="field">
          <label htmlFor="code">Code</label>
          <input
            id="code"
            ref={codeRef}
            className="input code-input"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={7}
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/[^\d ]/g, ""))}
          />
        </div>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn pri wide" disabled={busy}>
          {busy ? "Checking…" : mode === "signup" ? "Create my card" : "Log in"}
        </button>
        <p className="small soft">
          Wrong email or no code?{" "}
          <button type="button" className="btn link" onClick={() => { setStep("form"); setCode(""); setErr(""); }}>
            Go back
          </button>
        </p>
      </form>
    );

  return (
    <form className="box" onSubmit={start} noValidate>
      <div className="head">
        {mode === "signup" && <span className="pill">{TRIAL_DAYS} days free · then ${PRICE_PER_MONTH}/month</span>}
        <h1>{mode === "signup" ? "Your loyalty card, live today." : "Welcome back"}</h1>
        <p className="soft">
          {mode === "signup" ? (
            <>Already have an account? <a href="/login" style={{ color: "var(--cyan)" }}>Log in</a></>
          ) : (
            <>New to Veyro? <a href="/signup" style={{ color: "var(--cyan)" }}>Start your free week</a></>
          )}
        </p>
      </div>
      {mode === "signup" && (
        <>
          <div className="field">
            <label htmlFor="shop">Shop name</label>
            <input id="shop" className="input" autoComplete="organization" maxLength={40} placeholder="Fade House" value={shopName} onChange={(e) => setShopName(e.target.value)} />
          </div>
          <div className="field">
            <label htmlFor="industry">Type of business</label>
            <select id="industry" className="input" value={industry} onChange={(e) => setIndustry(e.target.value)}>
              {INDUSTRIES.map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </div>
        </>
      )}
      <div className="field">
        <label htmlFor="email">Email</label>
        <input id="email" className="input" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <span className="hint">We&apos;ll email you a code. No password to remember.</span>
      </div>
      {err && <p className="err" role="alert">{err}</p>}
      <button className="btn pri wide" disabled={busy}>
        {busy ? "Sending code…" : mode === "signup" ? "Start my free week →" : "Email me a code"}
      </button>
      {mode === "signup" && <p className="tiny soft">No credit card needed. By continuing you agree to Veyro&apos;s terms and privacy policy.</p>}
    </form>
  );
}
