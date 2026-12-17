import { describe, expect, it } from "vitest";
import { createTestDb } from "../helpers/test-db";
import { loadScenario } from "@/db/scenarios";
import { awardBadge } from "@/server/awards";
import { getPendingCelebrations } from "@/server/queries/child";
import { awards, badges, categories, settings } from "@/db/schema";
import { attemptPasscode } from "@/auth/passcode";
import { eq } from "drizzle-orm";

describe("e2e scenarios", () => {
  it("'empty' leaves a database that has never been set up", async () => {
    const db = await createTestDb();
    await loadScenario(db, "bedtime-history");
    await loadScenario(db, "empty");
    expect(await db.select().from(settings)).toEqual([]);
    expect(await db.select().from(categories)).toEqual([]);
    expect(await db.select().from(awards)).toEqual([]);
  });

  it("'demo' is set up for Sam with passcode 13579 and the sample world", async () => {
    const db = await createTestDb();
    await loadScenario(db, "demo");
    expect((await db.select().from(settings))[0].childName).toBe("Sam");
    expect((await attemptPasscode(db, "13579")).ok).toBe(true);
    expect((await db.select().from(categories)).map((c) => c.name).sort()).toEqual(["Bedtime", "Kindness", "Mornings"]);
  });

  it("'bedtime-history' puts the 5th Bedtime badge one tap from a Level 2 and Movie night", async () => {
    const db = await createTestDb();
    await loadScenario(db, "bedtime-history");
    expect(await getPendingCelebrations(db)).toEqual([]);
    const [inBed] = await db.select().from(badges).where(eq(badges.name, "In bed on time"));
    await awardBadge(db, { badgeId: inBed.id });
    const pending = await getPendingCelebrations(db);
    expect(pending.map((p) => (p.kind === "badge" ? `${p.name} L${p.level}` : `reward ${p.name}`))).toEqual([
      "In bed on time L1",
      "Bedtime Level 2 L2",
      "reward Movie night pick",
    ]);
  });
});
