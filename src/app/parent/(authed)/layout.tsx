import type { ReactNode } from "react";
import { requireParent } from "@/auth/guards";
import { IdleLock } from "@/components/parent/IdleLock";
import { ParentNav } from "@/components/parent/ParentNav";

export default async function ParentLayout({ children }: { children: ReactNode }) {
  await requireParent();
  return (
    <div className="flex min-h-dvh flex-col gap-[18px] bg-ground px-4 pt-5 pb-7 text-ink md:px-9 md:pt-6">
      <ParentNav />
      {children}
      <IdleLock />
    </div>
  );
}
