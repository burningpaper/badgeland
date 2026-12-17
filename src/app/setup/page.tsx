import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isSetUp } from "@/auth/guards";
import { setupAction } from "@/app/auth-actions";
import { GateShell } from "@/components/auth/GateShell";
import { SetupWizard } from "@/components/auth/SetupWizard";

export const metadata: Metadata = { title: "Set up Badgeworld" };

export default async function SetupPage() {
  if (await isSetUp()) redirect("/parent/login");
  return (
    <GateShell
      title="Welcome to Badgeworld"
      subtitle="Tell us who's collecting badges, then choose a 5‑digit code only grown-ups know."
    >
      <SetupWizard action={setupAction} />
    </GateShell>
  );
}
