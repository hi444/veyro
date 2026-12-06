import { notFound } from "next/navigation";
import QRCode from "qrcode";
import { appOrigin } from "@/lib/auth";
import { one, type Business, type Customer } from "@/lib/db";
import { LiveCard } from "./LiveCard";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your stamp card" };

export default async function CardPage({ params, searchParams }: { params: Promise<{ code: string }>; searchParams: Promise<{ new?: string }> }) {
  const { code } = await params;
  const { new: isNew } = await searchParams;
  const c = await one<Customer>("SELECT * FROM customers WHERE code = ?", code.toUpperCase());
  if (!c) notFound();
  const b = (await one<Business>("SELECT * FROM businesses WHERE id = ?", c.business_id))!;
  const url = `${await appOrigin()}/card/${c.code}`;
  const qrSvg = await QRCode.toString(url, { type: "svg", margin: 0, color: { dark: "#121426", light: "#ffffff" } });
  return (
    <main className="join">
      <div className="box" style={{ justifyItems: "center" }}>
        {isNew && (
          <div className="rise" style={{ textAlign: "center", display: "grid", gap: 6 }}>
            <h1 style={{ fontSize: 28 }}>You&apos;re in, {c.first_name}!</h1>
            <p className="soft">Show this card at the counter on every visit to collect your stamps.</p>
          </div>
        )}
        <LiveCard
          code={c.code}
          initialStamps={c.stamps}
          qrSvg={qrSvg}
          isNew={!!isNew}
          look={{ name: b.name, industry: b.industry, color: b.color, logo: b.logo, stampsRequired: b.stamps_required, reward: b.reward }}
        />
        <div className="walletbtns rise" style={{ width: "100%", maxWidth: 360, animationDelay: ".9s" }}>
          <div className="walletbtn" aria-disabled="true">Add to Apple Wallet · coming soon</div>
          <div className="walletbtn" aria-disabled="true">Add to Google Wallet · coming soon</div>
        </div>
        <p className="tiny soft rise" style={{ textAlign: "center", maxWidth: 360, animationDelay: "1.05s" }}>
          Keep this page: tap your browser&apos;s share button and choose “Add to Home Screen”, or bookmark it.
        </p>
        <p className="powered">
          {b.name} · powered by <a href="/">Veyro</a>
        </p>
      </div>
    </main>
  );
}
