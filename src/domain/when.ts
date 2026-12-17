/**
 * Friendly times for the parent screens, always in the household's timezone
 * (the server may be anywhere). "Today, 19:05" for the log; "Tuesday" or
 * "9 Dec" for when a reward was unlocked.
 */
import { TZDate } from "@date-fns/tz";
import { differenceInCalendarDays } from "date-fns";

function daysAgo(at: Date, now: Date, timeZone: string): number {
  return differenceInCalendarDays(new TZDate(now, timeZone), new TZDate(at, timeZone));
}

function format(at: Date, timeZone: string, options: Intl.DateTimeFormatOptions): string {
  return new Intl.DateTimeFormat("en-GB", { timeZone, ...options }).format(at);
}

export function whenLabel(at: Date, now: Date, timeZone: string): string {
  const time = format(at, timeZone, { hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
  const ago = daysAgo(at, now, timeZone);
  if (ago === 0) return `Today, ${time}`;
  if (ago === 1) return `Yesterday, ${time}`;
  return `${format(at, timeZone, { weekday: "short", day: "numeric", month: "short" })}, ${time}`;
}

export function dayLabel(at: Date, now: Date, timeZone: string): string {
  const ago = daysAgo(at, now, timeZone);
  if (ago === 0) return "today";
  if (ago === 1) return "yesterday";
  if (ago > 1 && ago < 7) return format(at, timeZone, { weekday: "long" });
  return format(at, timeZone, { day: "numeric", month: "short" });
}

/** For the child: "Today", "Last night" (after 5pm yesterday), "Yesterday", "Tuesday", "9 Dec". */
export function childWhen(at: Date, now: Date, timeZone: string): string {
  const ago = daysAgo(at, now, timeZone);
  if (ago === 0) return "Today";
  if (ago === 1) return new TZDate(at, timeZone).getHours() >= 17 ? "Last night" : "Yesterday";
  if (ago > 1 && ago < 7) return format(at, timeZone, { weekday: "long" });
  return format(at, timeZone, { day: "numeric", month: "short" });
}
