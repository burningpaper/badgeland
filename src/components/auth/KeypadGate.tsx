"use client";
/**
 * A keypad wired to a server action: the fifth digit submits, a failure shows
 * the server's sentence and clears the dots, success redirects (server side).
 */
import { startTransition, useActionState, useState } from "react";
import type { KeypadState } from "@/app/auth-actions";
import { PasscodePad } from "@/components/ui/PasscodePad";

type KeypadAction = (state: KeypadState, form: FormData) => Promise<KeypadState>;

export function KeypadGate({ action, fields = {} }: { action: KeypadAction; fields?: Record<string, string> }) {
  const [state, formAction, pending] = useActionState(action, { message: null });
  const [attempt, setAttempt] = useState(0);
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    setAttempt((n) => n + 1);
  }

  const submit = (code: string) => {
    const form = new FormData();
    form.set("code", code);
    for (const [name, value] of Object.entries(fields)) form.set(name, value);
    startTransition(() => formAction(form));
  };

  return <PasscodePad key={attempt} onComplete={submit} error={state.message} disabled={pending} />;
}
