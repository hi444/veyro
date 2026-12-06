"use client";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Card } from "@/components/Card";
import { CardFields, JoinPreview, SignupFields, type Settings } from "@/components/Editors";
import { Logo } from "@/components/Logo";
import { Scanner } from "@/components/Scanner";
import { Share } from "@/components/Share";
import { Confetti, CountUp, buzz } from "@/components/Motion";
import { PRICE_PER_MONTH, initials, subscribeUrl, timeAgo } from "@/lib/shared";

type CustomerRow = {
  id: number;
  code: string;
  firstName: string;
  birthday: string | null;
  stamps: number;
  totalVisits: number;
  rewardsRedeemed: number;
  lastVisitAt: number | null;
  createdAt: number;
  atRisk?: boolean;
  awayDays?: number;
};
type Stats = {
  activeCards: number;
  newCards30: number;
  visits30: number;
  rewards30: number;
  returnRate: number;
  rewardsReady: number;
  perWeek: { start: number; visits: number; newCards: number }[];
  atRisk: CustomerRow[];
  atRiskCount: number;
  activity: { type: string; created_at: number; first_name: string; stamps: number }[];
};

const TABS = [
  { id: "home", label: "Home", icon: <path d="M3 11l9-7 9 7v9a1 1 0 0 1-1 1h-5v-6h-6v6H4a1 1 0 0 1-1-1z" /> },
  { id: "customers", label: "Customers", icon: <><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.5 3.5 5.2" /></> },
  { id: "stamp", label: "Stamp", icon: <><rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" /><rect x="3" y="14" width="7" height="7" rx="1" /><path d="M14 14h3v3h-3zM18 18h3v3h-3zM14 20h1M20 14h1" /></> },
  { id: "card", label: "Card", icon: <><rect x="2.5" y="5" width="19" height="14" rx="3" /><path d="M2.5 10h19M6.5 15h4" /></> },
  { id: "share", label: "Share", icon: <><circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="M8.2 10.8l7.6-4.4M8.2 13.2l7.6 4.4" /></> },
] as const;
type Tab = (typeof TABS)[number]["id"];

const Icon = ({ children }: { children: React.ReactNode }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    {children}
  </svg>
);

async function api<T>(url: string, init?: RequestInit): Promise<T> {
  const r = await fetch(url, { ...init, headers: { "Content-Type": "application/json", ...(init?.headers || {}) } });
  if (r.status === 401) {
    location.href = "/login";
    throw new Error("Please log in again.");
  }
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw Object.assign(new Error(data.error || "Something went wrong."), { data, status: r.status });
  return data as T;
}

export function Dashboard({ initial, origin, email, dev }: { initial: Settings; origin: string; email: string; dev: boolean }) {
  const [tab, setTab] = useState<Tab>("home");
  const [biz, setBiz] = useState<Settings>(initial);
  const [billBusy, setBillBusy] = useState(false);
  const [billErr, setBillErr] = useState("");
  const [billNote, setBillNote] = useState<"" | "success" | "pending">("");

  useEffect(() => {
    const q = new URLSearchParams(location.search).get("billing");
    if (q === "success" || q === "pending") {
      setBillNote(q);
      history.replaceState(null, "", location.pathname + location.hash);
    }
  }, []);

  async function billing(path: "checkout" | "portal") {
    setBillErr("");
    setBillBusy(true);
    try {
      const r = await fetch(`/api/billing/${path}`, { method: "POST" });
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.url) throw new Error(d.error || "Something went wrong. Try again.");
      location.href = d.url;
    } catch (e) {
      setBillErr(e instanceof Error ? e.message : "Something went wrong.");
      setBillBusy(false);
    }
  }
  const subscribe = () => {
    if (biz.billing.stripe) billing("checkout");
    else window.open(subscribeUrl(email, biz.slug), "_blank", "noopener");
  };
  const manage = () => billing("portal");

  useEffect(() => {
    const read = () => {
      const h = location.hash.slice(1) as Tab;
      if (TABS.some((t) => t.id === h)) setTab(h);
    };
    read();
    addEventListener("hashchange", read);
    return () => removeEventListener("hashchange", read);
  }, []);
  const go = (t: Tab) => {
    setTab(t);
    history.replaceState(null, "", `#${t}`);
    scrollTo({ top: 0 });
  };

  const daysLeft = Math.max(0, Math.ceil((biz.trialEndsAt - Date.now()) / 86400_000));
  const joinUrl = `${origin}/c/${biz.slug}`;

  return (
    <>
      <div className="glow" />
      <header className="topbar">
        <Logo href="/dashboard" />
        <div className="right">
          <BillingTop billing={biz.billing} daysLeft={daysLeft} onSubscribe={subscribe} onManage={manage} busy={billBusy} />
          <span className="small soft hide-sm">{biz.name}</span>
          <button
            type="button"
            className="btn sm"
            onClick={async () => {
              await fetch("/api/auth/logout", { method: "POST" });
              location.href = "/login";
            }}
          >
            Log out
          </button>
        </div>
      </header>
      <main className="dash">
        {billErr && <div className="paybanner bad"><span>{billErr}</span></div>}
        {billNote === "success" && (
          <div className="paybanner ok">
            <strong>You're subscribed. Thank you!</strong>
            <span className="soft">Your card stays live. Manage billing anytime from the top bar.</span>
          </div>
        )}
        {billNote === "pending" && (
          <div className="paybanner">
            <span>We're confirming your payment with Stripe. Refresh this page in a minute.</span>
          </div>
        )}
        {biz.billing.state === "past_due" && (
          <div className="paybanner bad">
            <div>
              <strong>Your last payment didn't go through.</strong>
              <span className="soft"> Update your card so your stamp card stays live.</span>
            </div>
            <button type="button" className="btn pri" onClick={manage} disabled={billBusy}>Update card</button>
          </div>
        )}
        {((biz.billing.state === "trial" && daysLeft <= 2) || biz.billing.state === "unmanaged") && (
          <div className="paybanner">
            <div>
              <strong>{biz.billing.state === "trial" ? `Your free trial ends in ${daysLeft} ${daysLeft === 1 ? "day" : "days"}.` : "Your free trial has ended."}</strong>
              <span className="soft"> Keep your card live for ${PRICE_PER_MONTH}/month. Cancel anytime.</span>
            </div>
            <button type="button" className="btn pri" onClick={subscribe} disabled={billBusy}>Subscribe</button>
          </div>
        )}
        {biz.billing.state === "locked" && (
          <div className="paywall">
            <h2>{biz.billing.hasCustomer ? "Your subscription has ended" : "Your free week is over"}</h2>
            <p className="soft">
              Subscribe for ${PRICE_PER_MONTH}/month to keep stamping cards and signing up new customers. Your customers and their stamps are all still here.
            </p>
            <button type="button" className="btn pri" onClick={subscribe} disabled={billBusy}>
              {billBusy ? "Opening checkout…" : `Subscribe · $${PRICE_PER_MONTH}/month`}
            </button>
            <p className="tiny soft">Cancel anytime. Payments are handled by Stripe.</p>
          </div>
        )}
        {biz.billing.state !== "locked" && (<>
        <div className="tabs" role="tablist" aria-label="Dashboard sections">
          {TABS.map((t) => (
            <button key={t.id} role="tab" aria-selected={tab === t.id} className={t.id === "stamp" && tab !== "stamp" ? "stampbtn" : ""} onClick={() => go(t.id)}>
              <Icon>{t.icon}</Icon>
              {t.label}
            </button>
          ))}
        </div>
        <div className="tabpane" key={tab}>
        {tab === "home" && <Home biz={biz} go={go} dev={dev} />}
        {tab === "customers" && <Customers biz={biz} />}
        {tab === "stamp" && <Stamp biz={biz} />}
        {tab === "card" && <CardTab biz={biz} setBiz={setBiz} />}
        {tab === "share" && (
          <section className="panel box">
            <div className="bh">
              <h2>Get customers on your card</h2>
            </div>
            <Share joinUrl={joinUrl} />
            <p className="tiny soft">Signed in as {email}</p>
          </section>
        )}
        </div>
        </>)}
      </main>
      {biz.billing.state !== "locked" && <nav className="bottomnav" role="tablist" aria-label="Dashboard sections">
        {TABS.map((t) => (
          <button key={t.id} role="tab" aria-selected={tab === t.id} className={t.id === "stamp" ? "stampbtn" : ""} onClick={() => go(t.id)}>
            <span className="ic">
              <Icon>{t.icon}</Icon>
            </span>
            {t.label}
          </button>
        ))}
      </nav>}
    </>
  );
}

function Home({ biz, go, dev }: { biz: Settings; go: (t: Tab) => void; dev: boolean }) {
  const [s, setS] = useState<Stats | null>(null);
  const [err, setErr] = useState("");
  const [seeding, setSeeding] = useState(false);
  const load = useCallback(() => {
    api<Stats>("/api/stats").then(setS, (e) => setErr(e.message));
  }, []);
  useEffect(() => {
    load();
    const t = setInterval(load, 20000);
    return () => clearInterval(t);
  }, [load]);

  if (err) return <p className="err">{err}</p>;
  if (!s) return <p className="soft">Loading…</p>;

  if (!s.activeCards)
    return (
      <section className="panel empty">
        <Card look={biz} have={0} smallQr />
        <h2>No customers yet</h2>
        <p className="soft" style={{ maxWidth: "32em" }}>
          Print your poster and put it by the till, or share your signup link. Every card that joins shows up here.
        </p>
        <div className="linkrow" style={{ justifyContent: "center" }}>
          <button className="btn pri" onClick={() => go("share")}>Share my card</button>
          {dev && (
            <button
              className="btn"
              disabled={seeding}
              onClick={async () => {
                setSeeding(true);
                try {
                  await api("/api/dev/seed", { method: "POST" });
                  load();
                } finally {
                  setSeeding(false);
                }
              }}
            >
              {seeding ? "Adding…" : "Add sample customers (test only)"}
            </button>
          )}
        </div>
      </section>
    );

  const max = Math.max(1, ...s.perWeek.map((w) => w.visits + w.newCards));
  const fmt = (ms: number) => new Date(ms).toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const act: Record<string, string> = { join: "New card", stamp: "Stamp", reward: "Reward redeemed" };

  return (
    <>
      <div className="kpis">
        <div className="panel kpi" style={{ ["--i" as string]: 0 }}>
          <span className="l">Active cards</span>
          <span className="v"><CountUp value={s.activeCards} /></span>
          <span className="d">+{s.newCards30} in 30 days</span>
        </div>
        <div className="panel kpi" style={{ ["--i" as string]: 1 }}>
          <span className="l">Visits, last 30 days</span>
          <span className="v"><CountUp value={s.visits30} /></span>
        </div>
        <div className="panel kpi" style={{ ["--i" as string]: 2 }}>
          <span className="l">Came back at least once</span>
          <span className="v"><CountUp value={s.returnRate} suffix="%" /></span>
        </div>
        <div className="panel kpi" style={{ ["--i" as string]: 3 }}>
          <span className="l">Rewards, last 30 days</span>
          <span className="v"><CountUp value={s.rewards30} /></span>
          {s.rewardsReady > 0 && <span className="d" style={{ color: "var(--cyan)" }}>{s.rewardsReady} ready to claim</span>}
        </div>
      </div>
      <div className="two">
        <section className="panel box">
          <div className="bh">
            <h3>Visits per week</h3>
            <div className="legend">
              <span>Return visits</span>
              <span className="c">New cards</span>
            </div>
          </div>
          <div className="bars">
            {s.perWeek.map((w, i) => {
              const tot = w.visits + w.newCards;
              return (
                <div className="bar" key={w.start} style={{ ["--i" as string]: i }}>
                  <span className="n">{tot}</span>
                  <div className="col" style={{ height: `${(tot / max) * 150}px` }}>
                    <i style={{ height: `${tot ? (w.newCards / tot) * 100 : 0}%` }} />
                  </div>
                  <span className="w">{fmt(w.start)}</span>
                </div>
              );
            })}
          </div>
        </section>
        <section className="panel box">
          <div className="bh">
            <h3>At risk</h3>
            <span className="small soft">{s.atRiskCount} away much longer than usual</span>
          </div>
          {s.atRisk.length ? (
            <div className="list">
              {s.atRisk.map((c, i) => (
                <div className="row" key={c.id} style={{ ["--i" as string]: i }}>
                  <span className="av">{initials(c.firstName)}</span>
                  <span className="who">
                    {c.firstName}
                    <span>
                      {c.totalVisits} visits · away {c.awayDays} days
                    </span>
                  </span>
                  <span className="end">
                    <span className="chip">at risk</span>
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="soft small">Nobody is overdue. Nice.</p>
          )}
          <p className="tiny soft">Automatic “we miss you” messages are coming soon.</p>
        </section>
      </div>
      <section className="panel box">
        <div className="bh">
          <h3>Latest activity</h3>
        </div>
        <div className="list">
          {s.activity.map((a, i) => (
            <div className="row" key={i} style={{ ["--i" as string]: i }}>
              <span className="av">{initials(a.first_name)}</span>
              <span className="who">
                {a.first_name}
                <span>{act[a.type] || a.type}</span>
              </span>
              <span className="end small soft">{timeAgo(a.created_at)}</span>
            </div>
          ))}
        </div>
      </section>
    </>
  );
}

const FILTERS = ["All", "Regulars", "At risk", "New", "Birthday this month", "Reward ready"] as const;

function Customers({ biz }: { biz: Settings }) {
  const [rows, setRows] = useState<CustomerRow[] | null>(null);
  const [q, setQ] = useState("");
  const [f, setF] = useState<(typeof FILTERS)[number]>("All");
  const [err, setErr] = useState("");
  useEffect(() => {
    api<{ customers: CustomerRow[] }>("/api/customers").then((d) => setRows(d.customers), (e) => setErr(e.message));
  }, []);
  const month = String(new Date().getMonth() + 1).padStart(2, "0");
  const shown = useMemo(() => {
    if (!rows) return [];
    const needle = q.trim().toLowerCase();
    return rows.filter((c) => {
      if (needle && !c.firstName.toLowerCase().includes(needle) && !c.code.toLowerCase().includes(needle)) return false;
      if (f === "Regulars") return c.totalVisits >= 3;
      if (f === "At risk") return !!c.atRisk;
      if (f === "New") return Date.now() - c.createdAt < 14 * 86400_000;
      if (f === "Birthday this month") return c.birthday?.startsWith(month);
      if (f === "Reward ready") return c.stamps >= biz.stampsRequired;
      return true;
    });
  }, [rows, q, f, month, biz.stampsRequired]);

  if (err) return <p className="err">{err}</p>;
  return (
    <section className="panel box">
      <div className="bh">
        <h2>Customers</h2>
        <span className="small soft">{rows ? `${rows.length} cards` : "Loading…"}</span>
      </div>
      <input className="input" type="search" placeholder="Search by name or card code" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search customers" />
      <div className="seg" role="group" aria-label="Filter">
        {FILTERS.map((x) => (
          <button key={x} type="button" aria-pressed={f === x} onClick={() => setF(x)}>
            {x}
          </button>
        ))}
      </div>
      {rows && !shown.length ? (
        <p className="soft">{rows.length ? "Nobody matches that." : "No customers yet. Share your signup link to get your first cards."}</p>
      ) : (
        <div className="scroll">
          <table>
            <thead>
              <tr>
                <th>Customer</th>
                <th className="num">Card</th>
                <th className="num">Visits</th>
                <th>Last visit</th>
                <th className="hide-sm num">Rewards</th>
                <th className="hide-sm">Joined</th>
              </tr>
            </thead>
            <tbody>
              {shown.map((c) => (
                <tr key={c.id}>
                  <td>
                    <span className="namecell">
                      <span className="av">{initials(c.firstName)}</span>
                      <span>
                        {c.firstName}{" "}
                        {c.atRisk && <span className="chip">at risk</span>}
                        {c.stamps >= biz.stampsRequired && <span className="chip c">reward ready</span>}
                      </span>
                    </span>
                  </td>
                  <td className="num">
                    {c.stamps}/{biz.stampsRequired}
                  </td>
                  <td className="num">{c.totalVisits}</td>
                  <td className="nowrap">{timeAgo(c.lastVisitAt)}</td>
                  <td className="hide-sm num">{c.rewardsRedeemed}</td>
                  <td className="hide-sm nowrap">{timeAgo(c.createdAt)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type StampResult =
  | { kind: "ok"; c: CustomerRow; ready: boolean; action: "stamp" | "redeem" }
  | { kind: "cooldown"; c: CustomerRow; code: string; msg: string }
  | { kind: "error"; msg: string };

function Stamp({ biz }: { biz: Settings }) {
  const [result, setResult] = useState<StampResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [party, setParty] = useState(0);
  const [resultId, setResultId] = useState(0);
  const [manual, setManual] = useState("");
  const [q, setQ] = useState("");
  const [list, setList] = useState<CustomerRow[]>([]);

  useEffect(() => {
    const t = setTimeout(() => {
      api<{ customers: CustomerRow[] }>(`/api/customers?q=${encodeURIComponent(q)}`).then((d) => setList(d.customers.slice(0, 8)), () => {});
    }, 200);
    return () => clearTimeout(t);
  }, [q, result]);

  async function send(code: string, action: "stamp" | "redeem" = "stamp", force = false) {
    setBusy(true);
    try {
      const d = await api<{ customer: CustomerRow; rewardReady: boolean; action: "stamp" | "redeem" }>("/api/stamp", {
        method: "POST",
        body: JSON.stringify({ code, action, force }),
      });
      setResult({ kind: "ok", c: d.customer, ready: d.rewardReady, action: d.action });
      setResultId((n) => n + 1);
      if (d.rewardReady || d.action === "redeem") {
        setParty((n) => n + 1);
        buzz([60, 40, 60, 40, 120]);
      } else buzz(60);
    } catch (e) {
      const ex = e as Error & { data?: { cooldown?: boolean; customer?: CustomerRow } };
      if (ex.data?.cooldown && ex.data.customer) setResult({ kind: "cooldown", c: ex.data.customer, code, msg: ex.message });
      else setResult({ kind: "error", msg: ex.message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="stampwrap">
      <section className="panel box">
        <div className="bh">
          <h2>Stamp a card</h2>
        </div>
        <Scanner paused={busy} onCode={(t) => send(t)} />
        <form
          className="linkrow"
          onSubmit={(e) => {
            e.preventDefault();
            if (manual.trim()) send(manual.trim());
          }}
        >
          <input className="input" placeholder="Or type the card code, e.g. K7MQ-4XRT" value={manual} onChange={(e) => setManual(e.target.value)} aria-label="Card code" autoCapitalize="characters" />
          <button className="btn" disabled={busy}>
            Stamp
          </button>
        </form>
        <p className="tiny soft">One stamp per customer every 24 hours, so cards can&apos;t be stamped twice by mistake.</p>
      </section>
      <div style={{ display: "grid", gap: 14, alignContent: "start" }}>
        {result?.kind === "ok" && (
          <section className="result good" role="status" key={resultId}>
            <Confetti fire={party} />
            <span className="small" style={{ color: "var(--ok)", fontWeight: 600 }}>{result.action === "redeem" ? "Reward redeemed" : "Stamp added"}</span>
            <span className="big">{result.c.firstName}</span>
            <Card look={biz} have={result.c.stamps} smallQr animate={false} fresh={result.action === "stamp" ? result.c.stamps - 1 : undefined} />
            {result.ready ? (
              <>
                <p>
                  <b>Reward ready:</b> {biz.reward}. Hand it over, then tap below.
                </p>
                <button className="btn pri" disabled={busy} onClick={() => send(result.c.code, "redeem")}>
                  Redeem {biz.reward}
                </button>
              </>
            ) : (
              <p className="soft">{biz.stampsRequired - result.c.stamps} more visits to {biz.reward}.</p>
            )}
          </section>
        )}
        {result?.kind === "cooldown" && (
          <section className="result warn" role="status">
            <span className="big">{result.c.firstName}</span>
            <p>{result.msg} Stamp again only if this is a second visit today.</p>
            <div className="linkrow">
              <button className="btn" disabled={busy} onClick={() => send(result.code, "stamp", true)}>
                Stamp anyway
              </button>
              {result.c.stamps >= biz.stampsRequired && (
                <button className="btn pri" disabled={busy} onClick={() => send(result.code, "redeem")}>
                  Redeem {biz.reward}
                </button>
              )}
            </div>
          </section>
        )}
        {result?.kind === "error" && (
          <section className="result bad" role="alert">
            <p>{result.msg}</p>
          </section>
        )}
        <section className="panel box">
          <div className="bh">
            <h3>Customer forgot their phone?</h3>
          </div>
          <input className="input" type="search" placeholder="Search by first name" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search customers" />
          <div className="list">
            {list.map((c) => (
              <div className="row" key={c.id}>
                <span className="av">{initials(c.firstName)}</span>
                <span className="who">
                  {c.firstName}
                  <span>
                    {c.stamps}/{biz.stampsRequired} · {timeAgo(c.lastVisitAt)}
                  </span>
                </span>
                <span className="end">
                  <button className="btn sm" disabled={busy} onClick={() => send(c.code)}>
                    + Stamp
                  </button>
                </span>
              </div>
            ))}
            {!list.length && <p className="soft small">No customers found.</p>}
          </div>
        </section>
      </div>
    </div>
  );
}

function CardTab({ biz, setBiz }: { biz: Settings; setBiz: (s: Settings) => void }) {
  const [s, setS] = useState<Settings>(biz);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const set = (p: Partial<Settings>) => {
    setS((prev) => ({ ...prev, ...p }));
    setMsg(null);
  };
  const dirty = JSON.stringify(s) !== JSON.stringify(biz);

  async function save() {
    if (!s.name.trim() || !s.reward.trim()) return setMsg({ ok: false, text: "Shop name and reward can't be empty." });
    setBusy(true);
    try {
      const d = await api<{ business: Settings }>("/api/business", { method: "PUT", body: JSON.stringify({ ...s, headline: s.headline ?? "" }) });
      setBiz(d.business);
      setS(d.business);
      setMsg({ ok: true, text: "Saved. Customers see the new design next time they open their card." });
    } catch (e) {
      setMsg({ ok: false, text: (e as Error).message });
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="wiz" style={{ padding: 0 }}>
      <section className="form panel">
        <h2>Card design</h2>
        <CardFields s={s} set={set} />
        <h2 style={{ marginTop: 10 }}>Signup page</h2>
        <SignupFields s={s} set={set} />
        {msg && <p className={msg.ok ? "okmsg" : "err"}>{msg.text}</p>}
        <div className="nav">
          <button className="btn" disabled={!dirty || busy} onClick={() => { setS(biz); setMsg(null); }}>
            Undo changes
          </button>
          <button className="btn pri" disabled={!dirty || busy} onClick={save}>
            {busy ? "Saving…" : "Save changes"}
          </button>
        </div>
      </section>
      <aside className="prev">
        <Card look={s} have={Math.round(s.stampsRequired * 0.6)} />
        <JoinPreview s={s} />
      </aside>
    </div>
  );
}

function BillingTop({ billing, daysLeft, onSubscribe, onManage, busy }: { billing: Settings["billing"]; daysLeft: number; onSubscribe: () => void; onManage: () => void; busy: boolean }) {
  const { state } = billing;
  const pill =
    state === "trial" ? `Free trial · ${daysLeft} ${daysLeft === 1 ? "day" : "days"} left`
    : state === "active" ? `Active · $${PRICE_PER_MONTH}/mo`
    : state === "past_due" ? "Payment failed"
    : "Trial ended";
  const canManage = billing.stripe && billing.hasCustomer && (state === "active" || state === "past_due");
  return (
    <>
      <span className={`trial${state === "past_due" || state === "locked" ? " warn" : ""}`}>{pill}</span>
      {canManage ? (
        <button type="button" className="btn sm" onClick={onManage} disabled={busy}>Billing</button>
      ) : state !== "active" ? (
        <button type="button" className="btn sm pri" onClick={onSubscribe} disabled={busy}>Subscribe</button>
      ) : null}
    </>
  );
}
