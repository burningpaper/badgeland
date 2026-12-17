import type { Metadata } from "next";
import { requestDb } from "@/auth/guards";
import { ensureSettings } from "@/db/client";
import { getAdminRewards } from "@/server/queries/admin";
import { RewardAdmin } from "@/components/admin/RewardAdmin";

export const metadata: Metadata = { title: "Admin · Rewards · Badgeworld" };

export default async function AdminRewardsPage() {
  const db = await requestDb();
  const [data, settings] = await Promise.all([getAdminRewards(db), ensureSettings(db)]);
  return <RewardAdmin data={{ ...data, childName: settings.childName }} />;
}
