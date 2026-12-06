import "server-only";

/* Who runs Veyro. These emails can open /admin, and the first one gets an email
   whenever a shop signs up or starts paying. Override with ADMIN_EMAILS="a@x.com,b@y.com". */
export function adminEmails() {
  const list = (process.env.ADMIN_EMAILS || "veyroapps@gmail.com,izankhsu@gmail.com")
    .split(",")
    .map((e) => e.trim().toLowerCase())
    .filter(Boolean);
  return list;
}

export const isAdmin = (email: string) => adminEmails().includes(email.toLowerCase());

/* Emails the owner. Never throws: a failed notice must not break a signup or a payment. */
export async function notifyAdmin(subject: string, lines: string[]) {
  const to = adminEmails()[0];
  const key = process.env.RESEND_API_KEY;
  const text = lines.join("\n");
  if (!to || !key || process.env.NODE_ENV !== "production") {
    console.log(`[veyro] admin notice → ${to}: ${subject}\n${text}`);
    return;
  }
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || "Veyro <onboarding@resend.dev>", to, subject, text }),
    });
    if (!res.ok) console.error("[veyro] admin notice failed", res.status, await res.text().catch(() => ""));
  } catch (e) {
    console.error("[veyro] admin notice failed", e);
  }
}
