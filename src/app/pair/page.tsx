import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { isPairedDevice, isSetUp } from "@/auth/guards";
import { pairAction } from "@/app/auth-actions";
import { GateShell } from "@/components/auth/GateShell";
import { KeypadGate } from "@/components/auth/KeypadGate";

export const metadata: Metadata = { title: "Pair this device · Badgeworld" };

export default async function PairPage() {
  if (!(await isSetUp())) redirect("/setup");
  if (await isPairedDevice()) redirect("/");
  return (
    <GateShell
      title="Pair this device"
      subtitle="A grown-up enters the code once, and this device opens straight into Badgeworld from then on."
    >
      <KeypadGate action={pairAction} fields={{ label: "iPad" }} />
    </GateShell>
  );
}
