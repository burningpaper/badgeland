import type { Metadata } from "next";
import { requestDb } from "@/auth/guards";
import { AwardBoard } from "@/components/parent/AwardBoard";
import { getAwardScreen } from "@/server/queries/parent";

export const metadata: Metadata = { title: "Award a badge · Badgeworld" };

export default async function AwardPage() {
  const data = await getAwardScreen(await requestDb());
  return <AwardBoard data={data} />;
}
