import { redirect } from "next/navigation";
import { appOrigin, currentUser } from "@/lib/auth";
import { businessView } from "@/lib/business";
import { Wizard } from "./Wizard";

export const metadata = { title: "Set up your card · Veyro" };

export default async function OnboardingPage() {
  const me = await currentUser();
  if (!me) redirect("/login");
  return <Wizard initial={businessView(me.business)} origin={await appOrigin()} />;
}
