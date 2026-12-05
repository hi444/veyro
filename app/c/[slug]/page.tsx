import { notFound } from "next/navigation";
import { one, type Business } from "@/lib/db";
import { initials } from "@/lib/shared";
import { cardBackground } from "@/components/Card";
import { JoinForm } from "./JoinForm";

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = await one<Business>("SELECT name FROM businesses WHERE slug = ?", slug);
  return { title: b ? `${b.name} · Stamp card` : "Stamp card" };
}

export default async function JoinPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const b = await one<Business>("SELECT * FROM businesses WHERE slug = ?", slug);
  if (!b) notFound();
  return (
    <main className="join">
      <div className="box">
        <div className="hdr" style={{ background: cardBackground(b.color) }}>
          <div className="lg">{b.logo ? <img src={b.logo} alt="" /> : initials(b.name)}</div>
          <p style={{ fontWeight: 600, opacity: 0.9 }}>{b.name}</p>
          <h1 style={{ fontSize: 28 }}>{b.headline || "Get your stamp card"}</h1>
          <p style={{ opacity: 0.92 }}>
            A stamp every visit. After {b.stamps_required} visits: {b.reward}.
          </p>
          {!!b.join_bonus && <span className="bonus">1 free stamp when you join</span>}
        </div>
        <JoinForm slug={b.slug} askBirthday={!!b.ask_birthday} />
        <p className="powered">
          {b.name} · powered by <a href="/">Veyro</a>
        </p>
      </div>
    </main>
  );
}
