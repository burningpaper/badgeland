/** How a generation failure reaches the parent: an HTTP status and one calm sentence. */
import { GenerationError, type GenerationErrorKind } from "./claude";

const FAILURES: Record<GenerationErrorKind, { status: number; message: string }> = {
  refused: { status: 422, message: "Claude couldn't draw that one. Try describing it differently." },
  invalid: { status: 502, message: "That didn't come out right. Try again." },
  unavailable: { status: 503, message: "Claude is busy right now. Try again in a moment." },
  "not-configured": { status: 503, message: "Add an Anthropic API key to turn on generation." },
};

export function generationFailure(error: unknown): { status: number; message: string } {
  return error instanceof GenerationError ? FAILURES[error.kind] : FAILURES.unavailable;
}
