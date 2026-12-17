/**
 * Known starting points for the end-to-end journeys. Used only by the
 * test-only reset route, which exists only when BADGEWORLD_E2E=1 outside
 * production. "empty" is a database that has never been set up; "demo" is
 * set up for Sam (passcode 13579) with the sample world; "bedtime-history"
 * adds four collected Bedtime badges from previous days, so the 5th one
 * today levels up and unlocks Movie night pick.
 */
import { eq, getTableName, sql } from "drizzle-orm";
import type { Db } from "./client";
import * as schema from "./schema";
import { seedDemo } from "./seed";
import { setPasscode } from "@/auth/passcode";
import { awardBadge } from "@/server/awards";
import { collectAward } from "@/server/collect";

export const SCENARIOS = ["empty", "demo", "bedtime-history"] as const;
export type Scenario = (typeof SCENARIOS)[number];

const DAY_MS = 86_400_000;
const TABLES = [
  schema.rewardUnlocks,
  schema.awards,
  schema.awardEvents,
  schema.rewards,
  schema.levelCelebrations,
  schema.badges,
  schema.categories,
  schema.animations,
  schema.pairedDevices,
  schema.settings,
];

async function emptyEverything(db: Db) {
  const names = TABLES.map((t) => `"${getTableName(t)}"`).join(", ");
  await db.execute(sql.raw(`TRUNCATE TABLE ${names} CASCADE`));
}

export async function loadScenario(db: Db, scenario: Scenario): Promise<void> {
  await emptyEverything(db);
  if (scenario === "empty") return;

  // What first-run setup stores, minus the cookies: the journeys sign in and pair through the UI.
  await db.insert(schema.settings).values({ id: 1 }).onConflictDoNothing();
  await db.update(schema.settings).set({ childName: "Sam", timezone: "Europe/London" }).where(eq(schema.settings.id, 1));
  await setPasscode(db, "13579");
  const ids = await seedDemo(db); // also installs the prebuilt celebrations
  if (scenario === "demo") return;

  // The sample rewards were "set up" before this history, so it counts toward them.
  await db.update(schema.rewards).set({ countsFrom: new Date(Date.now() - 7 * DAY_MS) });
  const history = ["Teeth first time", "Stayed in bed", "Teeth first time", "Stayed in bed"];
  for (const [i, name] of history.entries()) {
    const now = new Date(Date.now() - (history.length - i) * DAY_MS);
    const result = await awardBadge(db, { badgeId: ids.badges[name], now });
    for (const award of result.awards) await collectAward(db, award.id, now);
  }
}
