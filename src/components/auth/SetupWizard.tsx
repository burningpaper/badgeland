"use client";
/**
 * First-run setup in three small steps: the child's name, a grown-up code,
 * and the same code again. Everything is sent to the server in one go at the
 * end; if the server says no (codes differ, already set up) we go back to
 * choosing the code with its message showing.
 */
import { startTransition, useActionState, useState } from "react";
import type { KeypadState } from "@/app/auth-actions";
import { PasscodePad } from "@/components/ui/PasscodePad";
import { PlasticButton } from "@/components/ui/plastic";

type Step = "name" | "code" | "confirm";
type SetupAction = (state: KeypadState, form: FormData) => Promise<KeypadState>;

function browserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC";
  } catch {
    return "UTC";
  }
}

export function SetupWizard({ action }: { action: SetupAction }) {
  const [state, formAction, pending] = useActionState(action, { message: null });
  const [step, setStep] = useState<Step>("name");
  const [childName, setChildName] = useState("");
  const [nameError, setNameError] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [seenState, setSeenState] = useState(state);
  if (state !== seenState) {
    setSeenState(state);
    setAttempt((n) => n + 1);
    if (state.message) setStep("code");
  }

  const confirmName = (event: React.FormEvent) => {
    event.preventDefault();
    if (!childName.trim()) return setNameError("Please enter a name.");
    setNameError(null);
    setStep("code");
  };

  const chooseCode = (value: string) => {
    setCode(value);
    setStep("confirm");
  };

  const confirmCode = (confirm: string) => {
    const form = new FormData();
    form.set("childName", childName.trim());
    form.set("code", code);
    form.set("confirm", confirm);
    form.set("timezone", browserTimezone());
    startTransition(() => formAction(form));
  };

  if (step === "name") {
    return (
      <form onSubmit={confirmName} className="mx-auto flex w-[360px] max-w-full flex-col gap-3">
        <label htmlFor="child-name" className="text-[15px] font-extrabold text-soft-ink">
          Child&apos;s first name
        </label>
        <input
          id="child-name"
          autoFocus
          autoComplete="off"
          maxLength={40}
          value={childName}
          onChange={(event) => setChildName(event.target.value)}
          className="min-h-14 rounded-[14px] border-2 border-line bg-white px-4 text-[20px] font-bold text-ink outline-none transition focus:border-select"
        />
        <p role="alert" className="m-0 min-h-6 text-[16px] font-bold text-danger">
          {nameError ?? ""}
        </p>
        <PlasticButton type="submit" size="lg">
          Next
        </PlasticButton>
      </form>
    );
  }

  const choosing = step === "code";
  return (
    <div className="flex flex-col items-center gap-2">
      <h2 className="m-0 font-display text-[24px] font-extrabold">
        {choosing ? "Choose a grown-up code" : "Enter it once more"}
      </h2>
      <PasscodePad
        key={`${step}-${attempt}`}
        onComplete={choosing ? chooseCode : confirmCode}
        error={choosing ? state.message : null}
        disabled={pending}
      />
    </div>
  );
}
