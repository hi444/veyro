"use client";
import { useEffect, useState } from "react";
import { Card } from "@/components/Card";
import type { CardLook } from "@/lib/shared";

/* The customer's card. Checks for new stamps every 8 seconds while the page is open. */
export function LiveCard({ code, initialStamps, qrSvg, look }: { code: string; initialStamps: number; qrSvg: string; look: CardLook }) {
  const [stamps, setStamps] = useState(initialStamps);
  useEffect(() => {
    const t = setInterval(async () => {
      if (document.hidden) return;
      try {
        const r = await fetch(`/api/card/${code}`, { cache: "no-store" });
        if (r.ok) setStamps((await r.json()).stamps);
      } catch {}
    }, 8000);
    return () => clearInterval(t);
  }, [code]);
  return <Card key={stamps} look={look} have={stamps} qrSvg={qrSvg} code={code} />;
}
