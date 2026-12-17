/**
 * POST {scenario} — wipe the database and load a known starting point for
 * the end-to-end journeys. It exists only when BADGEWORLD_E2E=1 and never in
 * production; everywhere else it answers 404 as if it weren't there.
 */
import { NextResponse } from "next/server";
import { z } from "zod";
import { getDb } from "@/db/client";

function enabled(): boolean {
  return process.env.BADGEWORLD_E2E === "1" && process.env.NODE_ENV !== "production";
}

export async function POST(request: Request) {
  if (!enabled()) return new NextResponse(null, { status: 404 });
  const { SCENARIOS, loadScenario } = await import("@/db/scenarios");
  const body = z.object({ scenario: z.enum(SCENARIOS) }).safeParse(await request.json().catch(() => null));
  if (!body.success) return NextResponse.json({ message: "Unknown scenario." }, { status: 400 });
  await loadScenario(await getDb(), body.data.scenario);
  return NextResponse.json({ ok: true });
}
