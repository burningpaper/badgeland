import type { ReactNode } from "react";
import { requestDb, requireDevice } from "@/auth/guards";
import { ChildNav } from "@/components/child/ChildNav";
import { LivePoller } from "@/components/LivePoller";
import { NightSky } from "@/components/ui/plastic";
import { getVersion } from "@/server/version";
import { CollectOverlay } from "@/components/CollectOverlay";
import { getPendingCelebrations } from "@/server/queries/child";

export default async function ChildLayout({ children }: { children: ReactNode }) {
  await requireDevice();
  const db = await requestDb();
  const version = await getVersion(db);
  const pending = await getPendingCelebrations(db);
  return (
    <NightSky className="flex flex-col gap-[18px] pl-[calc(20px+var(--safe-left))] pr-[calc(20px+var(--safe-right))] pt-[calc(24px+var(--safe-top))] pb-[calc(32px+var(--safe-bottom))] md:pl-[calc(36px+var(--safe-left))] md:pr-[calc(36px+var(--safe-right))] md:pt-[calc(26px+var(--safe-top))]">
      <ChildNav />
      {children}
      <CollectOverlay items={pending} />
      <LivePoller intervalMs={4000} initialVersion={version} />
    </NightSky>
  );
}
