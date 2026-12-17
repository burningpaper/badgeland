/**
 * Shared shape of the two generate routes: grown-ups only, a validated body,
 * one generation call, and every failure logged with its input and kind
 * before it becomes a calm sentence.
 */
import { NextResponse } from "next/server";
import type { z } from "zod";
import { isParent } from "@/auth/guards";
import { GenerationError } from "./claude";
import { generationFailure } from "./responses";

export async function handleGeneration<T extends z.ZodType, R>(
  label: string,
  request: Request,
  schema: T,
  generate: (input: z.infer<T>) => Promise<R>,
): Promise<NextResponse> {
  if (!(await isParent())) {
    return NextResponse.json({ message: "Please sign in again." }, { status: 401 });
  }
  const body = schema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return NextResponse.json({ message: body.error.issues[0]?.message ?? "That didn't look right." }, { status: 400 });
  }
  try {
    return NextResponse.json(await generate(body.data));
  } catch (error) {
    const kind = error instanceof GenerationError ? error.kind : "unexpected";
    console.warn(`[generate] ${label} failed`, { kind, input: body.data, error: error instanceof Error ? error.message : error });
    const { status, message } = generationFailure(error);
    return NextResponse.json({ message }, { status });
  }
}
