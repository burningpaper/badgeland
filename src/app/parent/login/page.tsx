import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isParent, isSetUp } from "@/auth/guards";
import { loginAction } from "@/app/auth-actions";
import { GateShell } from "@/components/auth/GateShell";
import { KeypadGate } from "@/components/auth/KeypadGate";

export const metadata: Metadata = { title: "Grown-ups only · Badgeworld" };

export default async function ParentLoginPage() {
  if (!(await isSetUp())) redirect("/setup");
  if (await isParent()) redirect("/parent");
  return (
    <GateShell
      title="Grown-ups only"
      subtitle="Enter your 5‑digit passcode"
      back={{ href: "/", label: "Back to Badgeworld" }}
    >
      <KeypadGate action={loginAction} />
    </GateShell>
  );
}
