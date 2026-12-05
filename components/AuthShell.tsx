import { Logo } from "./Logo";
import { Card } from "./Card";

export function AuthShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="auth">
      <div className="side">
        <Card look={{ name: "Fade House", industry: "Barbershop", color: "#3b16ff", logo: null, stampsRequired: 10, reward: "Free fade" }} have={7} smallQr />
        <h2>Customers keep it in their phone wallet.</h2>
        <p className="soft">They scan your QR once, tap “Add to Wallet”, and collect a stamp every visit. No app, no paper.</p>
      </div>
      <div className="main">
        <div style={{ position: "absolute", top: 18, left: "max(5vw, 20px)" }}>
          <Logo />
        </div>
        {children}
      </div>
    </div>
  );
}
