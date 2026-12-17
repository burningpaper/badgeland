/**
 * The one door an icon walks through on its way into the database. Every
 * save of a badge or reward icon is sanitised here, whoever drew it.
 */
import { InvalidSvgError, sanitizeIconSvg } from "@/generation/sanitize-svg";
import { ValidationError } from "@/server/errors";

export function safeIcon(svg: string | null): string | null {
  if (svg === null) return null;
  try {
    return sanitizeIconSvg(svg);
  } catch (error) {
    if (error instanceof InvalidSvgError) {
      console.warn("[admin] icon refused:", error.message);
      throw new ValidationError("That icon couldn't be used. Try making another.");
    }
    throw error;
  }
}
