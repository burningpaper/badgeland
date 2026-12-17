import type { Metadata } from "next";
import { parentDb } from "@/auth/guards";
import { getAdminBadges } from "@/server/queries/admin";
import { BadgeAdmin } from "@/components/admin/BadgeAdmin";

export const metadata: Metadata = { title: "Admin · Badges · Badgeworld" };

export default async function AdminBadgesPage() {
  const data = await getAdminBadges(await parentDb());
  return <BadgeAdmin data={data} />;
}
