"use client";
/** The two buttons on the Rewards and log screen, each a small server-action call with inline feedback. */
import { useState, useTransition } from "react";
import { deliverAction, undoAction } from "@/app/parent/actions";
import { PlasticButton } from "@/components/ui/plastic";
import type { ActionResult } from "@/server/action-result";

function useActionButton(run: () => Promise<ActionResult>) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const press = () =>
    startTransition(async () => {
      const result = await run();
      setError(result.ok ? null : result.message);
    });
  return { pending, error, press };
}

export function DeliverButton({ unlockId, rewardName }: { unlockId: string; rewardName: string }) {
  const { pending, error, press } = useActionButton(() => deliverAction(unlockId));
  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <PlasticButton size="sm" onClick={press} disabled={pending} aria-label={`Mark ${rewardName} delivered`}>
        {pending ? "Saving…" : "Mark delivered"}
      </PlasticButton>
      {error && (
        <span role="alert" className="max-w-48 text-right text-[13px] font-bold text-danger">
          {error}
        </span>
      )}
    </div>
  );
}

export function UndoButton({ eventId, badgeName }: { eventId: string; badgeName: string }) {
  const { pending, error, press } = useActionButton(() => undoAction(eventId));
  return (
    <div className="flex shrink-0 flex-col items-end gap-1">
      <button
        type="button"
        onClick={press}
        disabled={pending}
        aria-label={`Undo ${badgeName}`}
        className="min-h-11 rounded-[10px] border-2 border-line bg-white px-3.5 text-[14px] font-extrabold text-ink transition hover:border-danger hover:text-danger active:scale-[0.97] disabled:opacity-50"
      >
        {pending ? "Undoing…" : "Undo"}
      </button>
      {error && (
        <span role="alert" className="max-w-48 text-right text-[13px] font-bold text-danger">
          {error}
        </span>
      )}
    </div>
  );
}
