import { redirect } from "next/navigation";
import QRCode from "qrcode";
import { appOrigin, currentUser } from "@/lib/auth";
import { initials } from "@/lib/shared";
import { PrintButton } from "./PrintButton";

export const metadata = { title: "Counter poster · Veyro" };

export default async function PosterPage() {
  const me = await currentUser();
  if (!me) redirect("/login");
  const b = me.business;
  const url = `${await appOrigin()}/c/${b.slug}`;
  const svg = await QRCode.toString(url, { type: "svg", margin: 0, color: { dark: "#111111", light: "#ffffff" } });
  return (
    <div style={{ padding: "24px 16px" }}>
      <div className="noprint" style={{ display: "flex", gap: 12, justifyContent: "center", marginBottom: 20, flexWrap: "wrap" }}>
        <PrintButton />
        <a className="btn" href="/dashboard">
          Back to dashboard
        </a>
      </div>
      <div className="poster-sheet" style={{ width: "min(800px, 100%)", margin: "0 auto" }}>
        <div className="poster">
          <div style={{ width: 96, height: 96, borderRadius: 24, background: b.color, color: "#fff", display: "grid", placeItems: "center", font: "800 36px Lexend, sans-serif", overflow: "hidden" }}>
            {b.logo ? <img src={b.logo} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} /> : initials(b.name)}
          </div>
          <h1>{b.name}</h1>
          <p style={{ fontSize: 26, fontWeight: 600, maxWidth: "20em" }}>
            Collect a stamp every visit.
            <br />
            After {b.stamps_required}: <span style={{ color: b.color }}>{b.reward}</span>
          </p>
          <div className="qrbig" style={{ color: b.color }} dangerouslySetInnerHTML={{ __html: svg }} />
          <p style={{ fontSize: 22, fontWeight: 700 }}>Scan with your phone camera</p>
          <p style={{ fontSize: 17, color: "#555" }}>
            No app needed. Your card goes straight into Apple Wallet or Google Wallet.
            {b.join_bonus ? " Your first stamp is free." : ""}
          </p>
          <p style={{ fontSize: 13, color: "#888" }}>powered by Veyro</p>
        </div>
      </div>
    </div>
  );
}
