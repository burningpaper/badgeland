/**
 * Daily badges: "one toothbrushing badge a day". A day is the household's
 * calendar day (midnight to midnight in its timezone), not a UTC day and not a
 * rolling 24 hours — so DST days are 23 or 25 hours long, as they should be.
 */
import { TZDate } from "@date-fns/tz";
import { addDays, startOfDay } from "date-fns";
import type { BadgeKind } from "./types";

export function localDayRange(now: Date, timeZone: string): { start: Date; end: Date } {
  const start = startOfDay(new TZDate(now, timeZone));
  const end = startOfDay(addDays(start, 1));
  return { start: new Date(start.getTime()), end: new Date(end.getTime()) };
}

export type DailyStatus = { label: string; disabled: boolean };

/** The status line on the parent's award screen, and whether the badge can be awarded now. */
export function dailyStatus(kind: BadgeKind, dailyLimit: number | null, todayCount: number): DailyStatus {
  if (kind === "once") return { label: "One time only", disabled: false };
  if (kind === "perennial" || dailyLimit === null) return { label: "Anytime", disabled: false };
  if (todayCount >= dailyLimit) return { label: "Daily · earned today", disabled: true };
  return { label: `Daily · ${todayCount} of ${dailyLimit} today`, disabled: false };
}

/** True for any IANA timezone this runtime knows, e.g. "Europe/London". */
export function isKnownTimezone(timeZone: string): boolean {
  try {
    new Intl.DateTimeFormat("en-GB", { timeZone });
    return true;
  } catch {
    return false;
  }
}
