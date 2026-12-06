import { initials, type CardLook } from "@/lib/shared";

const CHECK = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.5l4.5 4.5L19 7.5" />
  </svg>
);
const GIFT = (
  <svg viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <rect x="3" y="8" width="18" height="13" rx="2" />
    <path d="M12 8v13M3 12h18M12 8S10 3 7.5 4.5 9 8 12 8zM12 8s2-5 4.5-3.5S15 8 12 8z" />
  </svg>
);

/* A few fixed squares that look like a QR code, for previews before a real card exists. */
function FakeQr({ seed }: { seed: string }) {
  let s = 7;
  for (const ch of seed) s = (s * 31 + ch.charCodeAt(0)) % 2147483647;
  const cells: React.ReactNode[] = [];
  for (let y = 0; y < 21; y++)
    for (let x = 0; x < 21; x++) {
      s = (s * 16807) % 2147483647;
      const eye = (x < 8 && y < 8) || (x > 12 && y < 8) || (x < 8 && y > 12);
      if (!eye && s % 2) cells.push(<rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" />);
    }
  const eye = (x: number, y: number) => (
    <g key={`e${x}${y}`}>
      <rect x={x} y={y} width="7" height="7" />
      <rect x={x + 1} y={y + 1} width="5" height="5" fill="#fff" />
      <rect x={x + 2} y={y + 2} width="3" height="3" />
    </g>
  );
  return (
    <svg viewBox="0 0 21 21" shapeRendering="crispEdges" fill="#121426">
      {cells}
      {eye(0, 0)}
      {eye(14, 0)}
      {eye(0, 14)}
    </svg>
  );
}

export function cardBackground(color: string) {
  return `radial-gradient(120% 90% at 100% 0%, color-mix(in srgb, ${color} 55%, #00e5ff), transparent 60%), linear-gradient(160deg, color-mix(in srgb, ${color} 85%, #fff), ${color} 45%, color-mix(in srgb, ${color} 70%, #000))`;
}

export function Card({
  look,
  have,
  qrSvg,
  code,
  smallQr,
  animate = true,
  enter = false,
  fresh,
}: {
  look: CardLook;
  have: number;
  qrSvg?: string;
  code?: string;
  smallQr?: boolean;
  animate?: boolean;
  /* slide the whole card in when it first appears */
  enter?: boolean;
  /* index of a stamp that was just added: it gets a burst instead of the slow stagger */
  fresh?: number;
}) {
  const total = look.stampsRequired;
  const n = Math.max(0, Math.min(have, total));
  const left = total - n;
  const cols = total > 10 ? 6 : total === 8 ? 4 : total === 6 ? 3 : 5;
  return (
    <div className={`card${enter ? " enter" : ""}${n >= total ? " done" : ""}`} style={{ background: cardBackground(look.color) }}>
      <span className="shine" aria-hidden="true" />
      <div className="top">
        <div className="lg">{look.logo ? <img src={look.logo} alt="" /> : initials(look.name || "Your Shop")}</div>
        <div>
          <div className="nm">{look.name || "Your Shop"}</div>
          <div className="ty">{look.industry} rewards</div>
        </div>
        <div className="ct">
          Stamps<b>{n}/{total}</b>
        </div>
      </div>
      <div className="stamps" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: total }, (_, i) =>
          i < n ? (
            <div
              key={i}
              className={`st on${i === fresh ? " fresh" : ""}`}
              style={{ color: look.color, animationDelay: i === fresh ? "0s" : animate ? `${(enter ? 0.45 : 0.2) + i * 0.08}s` : undefined, animationName: animate || i === fresh ? undefined : "none" }}
            >
              {CHECK}
            </div>
          ) : (
            <div key={i} className={`st${i === total - 1 ? " gift" : ""}${i === n ? " next" : ""}`}>{i === total - 1 ? GIFT : null}</div>
          )
        )}
      </div>
      <div className="reward">
        <b>{left ? `${left} more ${left === 1 ? "visit" : "visits"} to go` : "Reward ready! Show this at the counter."}</b>
        {look.reward} after {total} visits
      </div>
      <div className={`qr${smallQr ? " sm" : ""}`}>
        {qrSvg ? <div style={{ width: "100%", height: "100%" }} dangerouslySetInnerHTML={{ __html: qrSvg }} /> : <FakeQr seed={look.name || "veyro"} />}
      </div>
      {code && <div className="cardcode">{code}</div>}
    </div>
  );
}
