"use client";
import { useState } from "react";
import { COLORS, DEFAULT_REWARDS, INDUSTRIES, STAMP_OPTIONS, initials } from "@/lib/shared";
import { cardBackground } from "./Card";

export type Settings = {
  slug: string;
  name: string;
  industry: string;
  color: string;
  logo: string | null;
  stampsRequired: number;
  reward: string;
  joinBonus: boolean;
  askBirthday: boolean;
  headline: string | null;
  onboarded: boolean;
  trialEndsAt: number;
  billing: Billing;
};

export type Billing = {
  /* trial: free week running · active: paying · past_due: last payment failed (still works)
     locked: trial over and not paying · unmanaged: trial over but Stripe isn't connected yet */
  state: "trial" | "active" | "past_due" | "locked" | "unmanaged";
  stripe: boolean;
  hasCustomer: boolean;
  periodEnd: number | null;
};

/* Shrinks an uploaded logo to a 256px square so it stays small. */
function resizeLogo(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      const size = 256;
      const c = document.createElement("canvas");
      c.width = c.height = size;
      const ctx = c.getContext("2d")!;
      const s = Math.min(img.width, img.height);
      ctx.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(c.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error("bad image"));
    img.src = url;
  });
}

export function CardFields({ s, set }: { s: Settings; set: (p: Partial<Settings>) => void }) {
  const [logoErr, setLogoErr] = useState("");
  return (
    <div className="grid2">
      <div className="field">
        <label htmlFor="f-name">Shop name</label>
        <input id="f-name" className="input" maxLength={40} value={s.name} onChange={(e) => set({ name: e.target.value })} />
      </div>
      <div className="field">
        <label htmlFor="f-ind">Type of business</label>
        <select
          id="f-ind"
          className="input"
          value={s.industry}
          onChange={(e) => {
            const industry = e.target.value;
            const wasDefault = Object.values(DEFAULT_REWARDS).includes(s.reward);
            set({ industry, ...(wasDefault ? { reward: DEFAULT_REWARDS[industry] } : {}) });
          }}
        >
          {INDUSTRIES.map((i) => (
            <option key={i}>{i}</option>
          ))}
        </select>
      </div>
      <div className="field span2">
        <label htmlFor="f-logo">Logo</label>
        <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
          <input
            id="f-logo"
            className="input"
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={async (e) => {
              setLogoErr("");
              const f = e.target.files?.[0];
              if (!f) return;
              if (f.size > 8e6) return setLogoErr("That image is over 8 MB. Try a smaller one.");
              try {
                set({ logo: await resizeLogo(f) });
              } catch {
                setLogoErr("We couldn't read that image. Try a PNG or JPG.");
              }
            }}
          />
          {s.logo && (
            <button type="button" className="btn sm" onClick={() => set({ logo: null })}>
              Remove
            </button>
          )}
        </div>
        <span className="hint">Square works best. No logo? We&apos;ll use your initials.</span>
        {logoErr && <span className="err">{logoErr}</span>}
      </div>
      <div className="field span2">
        <span className="lab" id="f-col">Card colour</span>
        <div className="sws" role="group" aria-labelledby="f-col">
          {COLORS.map((c) => (
            <button key={c} type="button" className="sw" style={{ background: c }} aria-label={`Colour ${c}`} aria-pressed={s.color === c} onClick={() => set({ color: c })} />
          ))}
          <input type="color" aria-label="Pick any colour" value={s.color} onChange={(e) => set({ color: e.target.value })} />
        </div>
      </div>
      <div className="field span2">
        <span className="lab" id="f-st">Stamps to earn the reward</span>
        <div className="seg" role="group" aria-labelledby="f-st">
          {STAMP_OPTIONS.map((n) => (
            <button key={n} type="button" aria-pressed={s.stampsRequired === n} onClick={() => set({ stampsRequired: n })}>
              {n}
            </button>
          ))}
        </div>
      </div>
      <div className="field span2">
        <label htmlFor="f-rew">The reward</label>
        <input id="f-rew" className="input" maxLength={40} value={s.reward} onChange={(e) => set({ reward: e.target.value })} />
      </div>
    </div>
  );
}

export function SignupFields({ s, set }: { s: Settings; set: (p: Partial<Settings>) => void }) {
  return (
    <div style={{ display: "grid", gap: 18 }}>
      <div className="field">
        <label htmlFor="f-head">Headline on your signup page</label>
        <input
          id="f-head"
          className="input"
          maxLength={80}
          placeholder="Get your stamp card"
          value={s.headline ?? ""}
          onChange={(e) => set({ headline: e.target.value })}
        />
      </div>
      <label className="toggle">
        <input type="checkbox" checked={s.joinBonus} onChange={(e) => set({ joinBonus: e.target.checked })} />
        <span>
          <b>Give 1 free stamp for signing up</b>
          <br />
          <span className="soft small">Cards that start with a stamp get used more.</span>
        </span>
      </label>
      <label className="toggle">
        <input type="checkbox" checked={s.askBirthday} onChange={(e) => set({ askBirthday: e.target.checked })} />
        <span>
          <b>Ask for their birthday</b>
          <br />
          <span className="soft small">Month and day only. Used later for birthday rewards.</span>
        </span>
      </label>
    </div>
  );
}

/* What a customer sees after scanning the counter poster. */
export function JoinPreview({ s }: { s: Settings }) {
  return (
    <div className="phone">
      <div className="scr" style={{ background: "#05050c" }}>
        <div className="join" style={{ minHeight: 0, padding: 0 }}>
          <div className="box">
            <div className="hdr" style={{ background: cardBackground(s.color), padding: "20px 14px" }}>
              <div className="lg">{s.logo ? <img src={s.logo} alt="" /> : initials(s.name || "Your Shop")}</div>
              <h2 style={{ fontSize: 20 }}>{s.headline || "Get your stamp card"}</h2>
              <p style={{ fontSize: 13, opacity: 0.9 }}>
                A stamp every visit. After {s.stampsRequired} visits: {s.reward}.
              </p>
              {s.joinBonus && <span className="bonus" style={{ fontSize: 12 }}>1 free stamp when you join</span>}
            </div>
            <div className="panel" style={{ padding: 14, display: "grid", gap: 10 }}>
              <div className="input" style={{ minHeight: 40, color: "var(--faint)", fontSize: 14 }}>First name</div>
              {s.askBirthday && <div className="input" style={{ minHeight: 40, color: "var(--faint)", fontSize: 14 }}>Birthday (month, day)</div>}
              <div className="btn pri wide" style={{ minHeight: 40, fontSize: 14 }}>Get my card</div>
            </div>
            <p className="powered">{s.name || "Your shop"} · powered by Veyro</p>
          </div>
        </div>
      </div>
    </div>
  );
}
