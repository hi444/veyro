"use client";
import { useEffect, useState } from "react";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function JoinForm({ slug, askBirthday }: { slug: string; askBirthday: boolean }) {
  const [name, setName] = useState("");
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [agree, setAgree] = useState(false);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [existing, setExisting] = useState<string | null>(null);

  useEffect(() => {
    try {
      setExisting(localStorage.getItem(`veyro:card:${slug}`));
    } catch {}
  }, [slug]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setErr("");
    if (!name.trim()) return setErr("Please add your first name.");
    if ((month && !day) || (!month && day)) return setErr("Pick both the month and the day, or leave both empty.");
    if (!agree) return setErr("Please agree to the privacy policy to get your card.");
    setBusy(true);
    try {
      const res = await fetch(`/api/join/${encodeURIComponent(slug)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ firstName: name, birthday: month && day ? `${month}-${day}` : "" }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      try {
        localStorage.setItem(`veyro:card:${slug}`, data.code);
      } catch {}
      location.href = `/card/${data.code}?new=1`;
    } catch (e) {
      setErr((e as Error).message || "Something went wrong. Try again.");
      setBusy(false);
    }
  }

  return (
    <>
      {existing && (
        <a className="btn wide" href={`/card/${existing}`}>
          You already have a card here. Open it →
        </a>
      )}
      <form className="panel" onSubmit={submit} noValidate>
        <div className="field">
          <label htmlFor="j-name">First name</label>
          <input id="j-name" className="input" autoComplete="given-name" maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        {askBirthday && (
          <div className="field">
            <span className="lab" id="j-bday">
              Birthday <span className="soft small">(optional, for a birthday treat)</span>
            </span>
            <div className="bday" role="group" aria-labelledby="j-bday">
              <select className="input" aria-label="Month" value={month} onChange={(e) => setMonth(e.target.value)}>
                <option value="">Month</option>
                {MONTHS.map((m, i) => (
                  <option key={m} value={String(i + 1).padStart(2, "0")}>
                    {m}
                  </option>
                ))}
              </select>
              <select className="input" aria-label="Day" value={day} onChange={(e) => setDay(e.target.value)}>
                <option value="">Day</option>
                {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, "0")).map((d) => (
                  <option key={d} value={d}>
                    {Number(d)}
                  </option>
                ))}
              </select>
            </div>
          </div>
        )}
        <label className="toggle small">
          <input type="checkbox" checked={agree} onChange={(e) => setAgree(e.target.checked)} />
          <span className="soft">I agree to the privacy policy. The shop only sees my first name{askBirthday ? " and birthday" : ""}.</span>
        </label>
        {err && <p className="err" role="alert">{err}</p>}
        <button className="btn pri wide" disabled={busy}>
          {busy ? "Creating your card…" : "Get my card"}
        </button>
      </form>
    </>
  );
}
