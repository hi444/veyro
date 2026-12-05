"use client";
import { useState } from "react";
import { Card } from "@/components/Card";
import { CardFields, JoinPreview, SignupFields, type Settings } from "@/components/Editors";
import { Logo } from "@/components/Logo";
import { Share } from "@/components/Share";

const STEPS = ["Your card", "Signup page", "Go live"];

export function Wizard({ initial, origin }: { initial: Settings; origin: string }) {
  const [s, setS] = useState<Settings>(initial);
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const set = (p: Partial<Settings>) => setS((prev) => ({ ...prev, ...p }));

  async function save(extra: Record<string, unknown> = {}) {
    setErr("");
    if (!s.name.trim()) {
      setErr("Please add your shop's name.");
      return false;
    }
    if (!s.reward.trim()) {
      setErr("Please add the reward.");
      return false;
    }
    setBusy(true);
    try {
      const res = await fetch("/api/business", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...s, headline: s.headline ?? "", ...extra }),
      });
      if (res.status === 401) {
        location.href = "/login";
        return false;
      }
      if (!res.ok) throw new Error();
      const data = await res.json();
      setS(data.business);
      return true;
    } catch {
      setErr("We couldn't save that. Try again.");
      return false;
    } finally {
      setBusy(false);
    }
  }

  async function next() {
    if (step < 2) {
      if (await save()) {
        setStep(step + 1);
        scrollTo({ top: 0 });
      }
    } else if (await save({ onboarded: true })) location.href = "/dashboard";
  }

  const joinUrl = `${origin}/c/${s.slug}`;

  return (
    <>
      <div className="glow" />
      <header className="topbar">
        <Logo href="/dashboard" />
        <div className="steps" aria-label="Setup steps">
          {STEPS.map((t, i) => (
            <span key={t} style={{ display: "contents" }}>
              {i > 0 && <i />}
              <span className={i === step ? "on" : i < step ? "done" : ""} aria-current={i === step ? "step" : undefined}>
                <b>{i < step ? "✓" : i + 1}</b>
                {t}
              </span>
            </span>
          ))}
        </div>
      </header>
      <main className="wiz">
        <section className="form panel">
          {step === 0 && (
            <>
              <div style={{ display: "grid", gap: 6 }}>
                <h1>Design your card</h1>
                <p className="soft">This is what your customers see in Apple Wallet and Google Wallet. You can change it any time.</p>
              </div>
              <CardFields s={s} set={set} />
            </>
          )}
          {step === 1 && (
            <>
              <div style={{ display: "grid", gap: 6 }}>
                <h1>Your signup page</h1>
                <p className="soft">Customers land here when they scan your poster. It takes them about 10 seconds.</p>
              </div>
              <SignupFields s={s} set={set} />
            </>
          )}
          {step === 2 && (
            <>
              <div style={{ display: "grid", gap: 6 }}>
                <h1>You&apos;re ready to go live</h1>
                <p className="soft">Print the poster, stand it by the till, and stamp cards from your phone in the Stamp tab.</p>
              </div>
              <Share joinUrl={joinUrl} />
            </>
          )}
          {err && <p className="err" role="alert">{err}</p>}
          <div className="nav">
            {step > 0 ? (
              <button type="button" className="btn" onClick={() => setStep(step - 1)} disabled={busy}>
                ← Back
              </button>
            ) : (
              <span />
            )}
            <button type="button" className="btn pri" onClick={next} disabled={busy}>
              {busy ? "Saving…" : step === 2 ? "Open my dashboard →" : "Next →"}
            </button>
          </div>
        </section>
        <aside className="prev">
          {step === 1 ? <JoinPreview s={s} /> : <Card look={s} have={Math.round(s.stampsRequired * 0.6)} />}
          <p className="tiny soft" style={{ textAlign: "center", maxWidth: "28em" }}>
            {step === 1 ? "Preview of your signup page." : "Preview. Your real card gets its own QR code for each customer."}
          </p>
        </aside>
      </main>
    </>
  );
}
