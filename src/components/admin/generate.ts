/**
 * Calls one of the /api/generate routes from the admin forms. The routes
 * already answer failures with a sentence; this adds one for when the
 * request never reaches them.
 */
export type Generated<T> = { ok: true; value: T } | { ok: false; message: string };

const OFFLINE = "Couldn't reach Badgeworld. Check the connection and try again.";

export async function requestGeneration<T>(path: string, body: unknown): Promise<Generated<T>> {
  let response: Response;
  try {
    response = await fetch(path, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  } catch (error) {
    console.warn(`[generate] ${path} unreachable`, error);
    return { ok: false, message: OFFLINE };
  }
  const data = (await response.json().catch(() => null)) as (T & { message?: string }) | null;
  if (!response.ok || data === null) {
    return { ok: false, message: data?.message ?? "Something went wrong. Please try again." };
  }
  return { ok: true, value: data };
}

/** "teal starburst, drum roll" → "Teal starburst, drum roll", trimmed to fit an animation name. */
export function nameFromPrompt(prompt: string): string {
  const text = prompt.trim().replace(/\s+/g, " ");
  if (!text) return "Custom celebration";
  const capitalised = text[0].toUpperCase() + text.slice(1);
  return capitalised.length <= 40 ? capitalised : `${capitalised.slice(0, 39).trimEnd()}…`;
}
