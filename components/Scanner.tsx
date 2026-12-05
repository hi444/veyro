"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";

/* Reads QR codes from the phone's back camera. Calls onCode once per new code. */
export function Scanner({ onCode, paused }: { onCode: (text: string) => void; paused: boolean }) {
  const video = useRef<HTMLVideoElement>(null);
  const [state, setState] = useState<"off" | "starting" | "on" | "denied" | "unsupported">("off");
  const stream = useRef<MediaStream | null>(null);
  const last = useRef<{ text: string; at: number }>({ text: "", at: 0 });
  const cb = useRef(onCode);
  cb.current = onCode;
  const pausedRef = useRef(paused);
  pausedRef.current = paused;

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) return setState("unsupported");
    setState("starting");
    try {
      const s = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" }, audio: false });
      stream.current = s;
      if (video.current) {
        video.current.srcObject = s;
        await video.current.play();
      }
      setState("on");
    } catch {
      setState("denied");
    }
  }

  function stop() {
    stream.current?.getTracks().forEach((t) => t.stop());
    stream.current = null;
    setState("off");
  }

  useEffect(() => {
    if (state !== "on") return;
    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d", { willReadFrequently: true })!;
    const timer = setInterval(() => {
      const v = video.current;
      if (!v || pausedRef.current || v.readyState < 2) return;
      const w = 480;
      const h = Math.round((v.videoHeight / v.videoWidth) * w) || 360;
      canvas.width = w;
      canvas.height = h;
      ctx.drawImage(v, 0, 0, w, h);
      const img = ctx.getImageData(0, 0, w, h);
      const hit = jsQR(img.data, w, h, { inversionAttempts: "dontInvert" });
      if (hit?.data) {
        const now = Date.now();
        if (hit.data === last.current.text && now - last.current.at < 4000) return;
        last.current = { text: hit.data, at: now };
        cb.current(hit.data);
      }
    }, 220);
    return () => clearInterval(timer);
  }, [state]);

  useEffect(() => () => stop(), []);

  return (
    <div className="cam">
      <video ref={video} playsInline muted style={{ display: state === "on" ? "block" : "none" }} />
      {state === "on" && <div className="frame" />}
      {state === "on" && <div className="msg">Point the camera at the QR code on the customer&apos;s card</div>}
      {state !== "on" && (
        <div style={{ display: "grid", gap: 12, justifyItems: "center", padding: 20, textAlign: "center" }}>
          {state === "denied" && <p className="err">Camera access was blocked. Allow it in your browser settings, or type the code below.</p>}
          {state === "unsupported" && <p className="err">This browser can&apos;t use the camera here. Type the code below instead.</p>}
          <button type="button" className="btn pri" onClick={start} disabled={state === "starting"}>
            {state === "starting" ? "Starting camera…" : "Start camera"}
          </button>
          <p className="tiny soft">Works best on your phone, pointed at the customer&apos;s screen.</p>
        </div>
      )}
      {state === "on" && (
        <button type="button" className="btn sm" style={{ position: "absolute", top: 10, right: 10 }} onClick={stop}>
          Stop
        </button>
      )}
    </div>
  );
}
