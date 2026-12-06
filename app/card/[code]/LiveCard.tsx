"use client";
import { useEffect, useRef, useState } from "react";
import { Card } from "@/components/Card";
import { Confetti, Tilt, buzz } from "@/components/Motion";
import type { CardLook } from "@/lib/shared";

/* The customer's card. Checks for new stamps every 8 seconds while the page is open,
   and celebrates when one lands. */
export function LiveCard({ code, initialStamps, qrSvg, look, isNew }: { code: string; initialStamps: number; qrSvg: string; look: CardLook; isNew?: boolean }) {
  const [stamps, setStamps] = useState(initialStamps);
  const [fresh, setFresh] = useState<number | undefined>();
  const [toast, setToast] = useState<{ id: number; text: string } | null>(null);
  const [party, setParty] = useState(0);
  const prev = useRef(initialStamps);

  // Celebrate on open if the reward is ready, or when a new card was just made.
  useEffect(() => {
    if (initialStamps >= look.stampsRequired || isNew) {
      const t = setTimeout(() => setParty((p) => p + 1), 900);
      return () => clearTimeout(t);
    }
  }, [initialStamps, look.stampsRequired, isNew]);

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

  useEffect(() => {
    const before = prev.current;
    prev.current = stamps;
    if (stamps > before) {
      setFresh(stamps - 1);
      const done = stamps >= look.stampsRequired;
      setToast({ id: Date.now(), text: done ? "Reward unlocked!" : "+1 stamp" });
      buzz(done ? [60, 40, 60, 40, 120] : 60);
      if (done) setParty((p) => p + 1);
    } else if (stamps < before) {
      // reward was redeemed: the card starts over
      setFresh(undefined);
      setToast({ id: Date.now(), text: "Reward redeemed. Enjoy!" });
    }
  }, [stamps, look.stampsRequired]);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 2600);
    return () => clearTimeout(t);
  }, [toast]);

  return (
    <div className="livecard">
      {toast && (
        <div key={toast.id} className="stamptoast" role="status">
          {toast.text}
        </div>
      )}
      <Tilt>
        <Card look={look} have={stamps} qrSvg={qrSvg} code={code} enter fresh={fresh} />
      </Tilt>
      <Confetti fire={party} />
    </div>
  );
}
