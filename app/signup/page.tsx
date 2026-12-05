import { redirect } from "next/navigation";
import { AuthFlow } from "@/components/AuthFlow";
import { AuthShell } from "@/components/AuthShell";
import { currentUser } from "@/lib/auth";

export const metadata = { title: "Start free · Veyro" };

export default async function SignupPage() {
  if (await currentUser()) redirect("/dashboard");
  return (
    <AuthShell>
      <AuthFlow mode="signup" />
    </AuthShell>
  );
}
