import { redirect } from "next/navigation";
import { appOrigin, currentUser } from "@/lib/auth";
import { businessView } from "@/lib/business";
import { Dashboard } from "./Dashboard";

export const metadata = { title: "Dashboard · Veyro" };

export default async function DashboardPage() {
  const me = await currentUser();
  if (!me) redirect("/login");
  if (!me.business.onboarded) redirect("/onboarding");
  return <Dashboard initial={businessView(me.business)} origin={await appOrigin()} email={me.email} dev={process.env.NODE_ENV !== "production"} />;
}
