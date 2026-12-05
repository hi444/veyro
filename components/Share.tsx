"use client";
import { useEffect, useState } from "react";
import QRCode from "qrcode";

export function useQrSvg(text: string) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    let live = true;
    QRCode.toString(text, { type: "svg", margin: 0, color: { dark: "#121426", light: "#ffffff" } }).then((s) => live && setSvg(s));
    return () => {
      live = false;
    };
  }, [text]);
  return svg;
}

export function Share({ joinUrl }: { joinUrl: string }) {
  const svg = useQrSvg(joinUrl);
  const [copied, setCopied] = useState(false);
  return (
    <div className="sharebox">
      <div className="qr" style={{ width: 168, height: 168, margin: 0 }} dangerouslySetInnerHTML={{ __html: svg }} />
      <div style={{ display: "grid", gap: 14 }}>
        <div className="field">
          <label htmlFor="joinlink">Your signup link</label>
          <div className="linkrow">
            <input id="joinlink" className="input" readOnly value={joinUrl} onFocus={(e) => e.target.select()} />
            <button
              type="button"
              className="btn"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(joinUrl);
                  setCopied(true);
                  setTimeout(() => setCopied(false), 2000);
                } catch {}
              }}
            >
              {copied ? "Copied" : "Copy"}
            </button>
          </div>
          <span className="hint">Put it in your Instagram bio, Google profile and booking confirmations.</span>
        </div>
        <div className="linkrow">
          <a className="btn pri" href="/poster" target="_blank" rel="noreferrer">
            Print counter poster
          </a>
          <a className="btn" href={joinUrl} target="_blank" rel="noreferrer">
            Try it as a customer
          </a>
        </div>
      </div>
    </div>
  );
}
