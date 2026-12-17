import type { ReactNode } from "react";
import { requestDb, requireDevice } from "@/auth/guards";
import { ChildNav } from "@/components/child/ChildNav";
import { LivePoller } from "@/components/LivePoller";
import { NightSky } from "@/components/ui/plastic";
import { getVersion } from "@/server/version";

export default async function ChildLayout({ children }: { children: ReactNode }) {
  await requireDevice();
  const version = await getVersion(await requestDb());
  return (
    <NightSky className="flex flex-col gap-[18px] px-5 pt-6 pb-8 md:px-9 md:pt-[26px]">
      <ChildNav />
      {children}
      <LivePoller intervalMs={4000} initialVersion={version} />
    </NightSky>
  );
}
