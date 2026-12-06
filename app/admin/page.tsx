import { notFound, redirect } from "next/navigation";
import { currentUser } from "@/lib/auth";
import { adminEmails, isAdmin } from "@/lib/admin";
import { billingFor } from "@/lib/billing";
import { all, type Business } from "@/lib/db";
import { PRICE_PER_MONTH } from "@/lib/shared";

export const metadata = { title: "Admin · Veyro", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

type Row = Business & { email: string | null; customers: number | string; stamps: number | string; rewards: number | string; last_activity: number | string | null };

const DAY = 86400_000;

function ago(ms: number) {
  const d = Date.now() - ms;
  if (d < 60_000) return "just now";
  if (d < 3600_000) return `${Math.round(d / 60_000)} min ago`;
  if (d < DAY) return `${Math.round(d / 3600_000)} h ago`;
  const days = Math.round(d / DAY);
  return days === 1 ? "yesterday" : `${days} days ago`;
}

const STATUS = {
  trial: { label: "Free trial", cls: "trial" },
  active: { label: "Paying", cls: "paid" },
  past_due: { label: "Payment failed", cls: "bad" },
  locked: { label: "Trial ended", cls: "off" },
  unmanaged: { label: "Trial ended", cls: "off" },
} as const;

export default async function AdminPage() {
  const me = await currentUser();
  if (!me) redirect("/login");
  if (!isAdmin(me.email)) notFound();

  const rows = await all<Row>(
    `SELECT b.*, u.email,
       (SELECT COUNT(*) FROM customers c WHERE c.business_id = b.id) AS customers,
       (SELECT COUNT(*) FROM events e WHERE e.business_id = b.id AND e.type = 'stamp') AS stamps,
       (SELECT COUNT(*) FROM events e WHERE e.business_id = b.id AND e.type = 'reward') AS rewards,
       (SELECT MAX(e.created_at) FROM events e WHERE e.business_id = b.id) AS last_activity
     FROM businesses b LEFT JOIN users u ON u.business_id = b.id
     ORDER BY b.created_at DESC`
  );

  const admins = adminEmails();
  const shops = rows.map((r) => {
    const billing = billingFor(r);
    return {
      ...r,
      billing,
      mine: !!r.email && admins.includes(r.email.toLowerCase()),
      customers: Number(r.customers),
      stamps: Number(r.stamps),
      rewards: Number(r.rewards),
      last: r.last_activity ? Number(r.last_activity) : null,
      daysLeft: Math.max(0, Math.ceil((Number(r.trial_ends_at) - Date.now()) / DAY)),
    };
  });

  const real = shops.filter((s) => !s.mine);
  const paying = real.filter((s) => s.billing.state === "active").length;
  const trials = real.filter((s) => s.billing.state === "trial").length;
  const week = real.filter((s) => Date.now() - Number(s.created_at) < 7 * DAY).length;

  return (
    <main className="adm">
      <div className="sky" />
      <header className="adm-head">
        <div>
          <span className="pill">Admin</span>
          <h1>Signups</h1>
          <p className="soft small">Only you can see this page. Your own accounts are marked “You” and left out of the totals.</p>
        </div>
        <a className="btn sm" href="/dashboard">Back to dashboard</a>
      </header>

      <section className="adm-kpis">
        <div className="panel adm-kpi"><span className="l">Shops signed up</span><span className="v">{real.length}</span></div>
        <div className="panel adm-kpi"><span className="l">New this week</span><span className="v">{week}</span></div>
        <div className="panel adm-kpi"><span className="l">On free trial</span><span className="v">{trials}</span></div>
        <div className="panel adm-kpi"><span className="l">Paying</span><span className="v">{paying}</span><span className="soft tiny">${paying * PRICE_PER_MONTH}/month</span></div>
      </section>

      {shops.length === 0 ? (
        <p className="soft">No shops yet.</p>
      ) : (
        <section className="adm-list">
          {shops.map((s) => {
            const st = STATUS[s.billing.state];
            return (
              <article className={`panel adm-shop${s.mine ? " mine" : ""}`} key={s.id}>
                <div className="adm-top">
                  <span className="adm-dot" style={{ background: s.color }} />
                  <div className="adm-name">
                    <h3>{s.name}</h3>
                    <span className="soft tiny">{s.industry} · signed up {ago(Number(s.created_at))}</span>
                  </div>
                  {s.mine && <span className="adm-tag you">You</span>}
                  <span className={`adm-tag ${st.cls}`}>
                    {st.label}
                    {s.billing.state === "trial" ? ` · ${s.daysLeft} ${s.daysLeft === 1 ? "day" : "days"} left` : ""}
                  </span>
                </div>
                <a className="adm-email" href={`mailto:${s.email ?? ""}`}>{s.email ?? "no owner"}</a>
                <div className="adm-stats">
                  <span><b>{s.customers}</b> customers</span>
                  <span><b>{s.stamps}</b> stamps</span>
                  <span><b>{s.rewards}</b> rewards</span>
                  <span>{s.last ? `active ${ago(s.last)}` : s.onboarded ? "no activity yet" : "hasn't finished setup"}</span>
                </div>
                <a className="btn link tiny" href={`/c/${s.slug}`} target="_blank" rel="noopener">Open their join page ↗</a>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}
