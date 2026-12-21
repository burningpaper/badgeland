import type { ReactNode } from "react";
import { requireParent } from "@/auth/guards";
import { IdleLock } from "@/components/parent/IdleLock";
import { ParentNav } from "@/components/parent/ParentNav";

export default async function ParentLayout({ children }: { children: ReactNode }) {
  await requireParent();
  return (
    <div className="flex min-h-dvh flex-col gap-[18px] bg-ground pl-[calc(16px+var(--safe-left))] pr-[calc(16px+var(--safe-right))] pt-[calc(20px+var(--safe-top))] pb-[calc(28px+var(--safe-bottom))] text-ink md:pl-[calc(36px+var(--safe-left))] md:pr-[calc(36px+var(--safe-right))] md:pt-[calc(24px+var(--safe-top))]">
      <ParentNav />
      {children}
      <IdleLock />
    </div>
  );
}
