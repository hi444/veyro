import { redirect } from "next/navigation";
import { AuthFlow } from "@/components/AuthFlow";
import { AuthShell } from "@/components/AuthShell";
import { currentUser } from "@/lib/auth";

export const metadata = { title: "Log in · Veyro" };

export default async function LoginPage() {
  if (await currentUser()) redirect("/dashboard");
  return (
    <AuthShell>
      <AuthFlow mode="login" />
    </AuthShell>
  );
}
