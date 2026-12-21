"use client";
/**
 * Create or edit one reward: its name, what unlocks it, whether it repeats,
 * and its look. The target is shown as "[5] [badges of any level] [in
 * Bedtime]", or "[3] [Teeth first time badges]" for one specific badge.
 */
import { useCallback, useState, useTransition } from "react";
import type { BadgeKind, Level, RewardTarget } from "@/domain/types";
import { PLASTIC } from "@/domain/colour";
import { NEW_REWARD_COUNTING } from "@/domain/copy";
import type { AdminReward } from "@/server/queries/admin";
import { archiveRewardAction, saveRewardAction } from "@/app/parent/(authed)/admin/actions";
import { REWARD_RECIPE } from "@/celebration/prebuilt";
import { playSound } from "@/celebration/sound";
import { SEED_ICONS } from "@/components/badge/icons";
import { PlasticButton } from "@/components/ui/plastic";
import { CelebrationPreview } from "./CelebrationPreview";
import { IconField } from "./IconField";
import { choiceFromTarget, targetFromChoice, type TargetChoice } from "./reward-target";
import { ConfirmDialog, EditorPanel, Field, FormError, PanelTitle, fieldClass, labelClass } from "./ui";

type CategoryOption = { id: string; name: string; colour: string };
type BadgeOption = { id: string; name: string; categoryName: string; level: Level; isRollup: boolean; kind: BadgeKind };

type Props = {
  reward: AdminReward | null;
  childName: string;
  categories: CategoryOption[];
  badges: BadgeOption[];
  onSaved: (rewardId: string) => void;
  onDone: () => void;
};

type Draft = {
  name: string;
  description: string;
  colour: string;
  iconSvg: string | null;
  iconPrompt: string | null;
  requiredCount: number;
  repeatable: boolean;
  choice: TargetChoice;
  categoryId: string;
};

function draftFrom(reward: AdminReward | null, categories: CategoryOption[]): Draft {
  const fallbackCategory = categories[0]?.id ?? "";
  if (!reward) {
    return {
      name: "",
      description: "",
      colour: PLASTIC.digger.base,
      iconSvg: SEED_ICONS.gift,
      iconPrompt: null,
      requiredCount: 5,
      repeatable: false,
      choice: "any",
      categoryId: fallbackCategory,
    };
  }
  const { choice, categoryId } = choiceFromTarget(reward.target);
  return { ...reward, choice, categoryId: categoryId ?? fallbackCategory };
}

export function RewardEditor({ reward, childName, categories, badges, onSaved, onDone }: Props) {
  const [draft, setDraft] = useState(() => draftFrom(reward, categories));
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [pending, startTransition] = useTransition();
  const closePreview = useCallback(() => setPreviewing(false), []);

  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));
  const countsOneBadge = draft.choice.startsWith("badge:");
  const targetBadge = badges.find((b) => `badge:${b.id}` === draft.choice);
  const unknownBadge = countsOneBadge && !targetBadge;
  // A one-time-only badge is earned once, ever: the reward needs exactly 1 and can't repeat.
  const onceBadge = targetBadge?.kind === "once" ? targetBadge : null;
  const chooseTarget = (choice: TargetChoice) => {
    const once = badges.some((b) => `badge:${b.id}` === choice && b.kind === "once");
    set(once ? { choice, requiredCount: 1, repeatable: false } : { choice });
  };
  const noun = draft.requiredCount === 1 ? "badge" : "badges";

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const target: RewardTarget = targetFromChoice(draft.choice, draft.categoryId);
    const input = {
      ...(reward ? { id: reward.id } : {}),
      name: draft.name,
      description: draft.description,
      colour: draft.colour,
      iconSvg: draft.iconSvg,
      iconPrompt: draft.iconPrompt,
      requiredCount: draft.requiredCount,
      repeatable: draft.repeatable,
      target,
    };
    startTransition(async () => {
      const result = await saveRewardAction(input);
      if (result.ok) onSaved(result.id);
      else setError(result.message);
    });
  };

  const archive = () =>
    startTransition(async () => {
      const result = await archiveRewardAction(reward!.id);
      setConfirming(false);
      if (result.ok) onDone();
      else setError(result.message);
    });

  return (
    <EditorPanel aria-labelledby="reward-editor-title" className="rise">
      <form onSubmit={save} className="flex grow flex-col gap-4" noValidate>
        <PanelTitle id="reward-editor-title">{reward ? "Edit reward" : "New reward"}</PanelTitle>
        <Field label="Reward name">
          {(id) => (
            <input
              id={id}
              className={fieldClass}
              value={draft.name}
              maxLength={40}
              autoComplete="off"
              onChange={(e) => set({ name: e.target.value })}
            />
          )}
        </Field>
        <Field label="How you earn this">
          {(id) => (
            <textarea
              id={id}
              rows={2}
              maxLength={200}
              className={`${fieldClass} resize-none py-3`}
              value={draft.description}
              onChange={(e) => set({ description: e.target.value })}
            />
          )}
        </Field>

        <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
          <legend className={`${labelClass} mb-1.5 p-0`}>Unlocks when {childName} has earned</legend>
          <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-2.5 sm:grid-cols-[88px_minmax(0,1.2fr)_minmax(0,1fr)]">
            <input
              type="number"
              inputMode="numeric"
              aria-label="How many"
              min={1}
              max={500}
              className={`${fieldClass} disabled:opacity-60`}
              value={draft.requiredCount}
              disabled={onceBadge !== null}
              onChange={(e) => set({ requiredCount: Number(e.target.value) })}
            />
            <select
              aria-label="What counts"
              className={fieldClass}
              value={draft.choice}
              onChange={(e) => chooseTarget(e.target.value as TargetChoice)}
            >
              <option value="any">{noun} of any level</option>
              {([1, 2, 3] as const).map((level) => (
                <option key={level} value={`level-${level}`}>
                  Level {level} {noun}
                </option>
              ))}
              <optgroup label="One particular badge">
                {unknownBadge && <option value={draft.choice}>A badge that has been deleted</option>}
                {badges.map((b) => (
                  <option key={b.id} value={`badge:${b.id}`}>
                    {b.name} {noun} ({b.categoryName})
                  </option>
                ))}
              </optgroup>
            </select>
            {!countsOneBadge && (
              <select
                aria-label="In category"
                className={`${fieldClass} max-sm:col-span-2`}
                value={draft.categoryId}
                onChange={(e) => set({ categoryId: e.target.value })}
              >
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    in {c.name}
                  </option>
                ))}
              </select>
            )}
          </div>
          {onceBadge && (
            <p className="m-0 text-[13px] font-semibold text-soft-ink">
              {onceBadge.name} is one time only, so this reward unlocks the moment it&apos;s earned.
            </p>
          )}
          <p className="m-0 text-[13px] font-semibold text-soft-ink">{reward?.counting ?? NEW_REWARD_COUNTING}</p>
        </fieldset>

        {!onceBadge && (
          <label className="flex cursor-pointer items-center gap-3 text-[17px] font-bold">
            <input
              type="checkbox"
              checked={draft.repeatable}
              onChange={(e) => set({ repeatable: e.target.checked })}
              className="h-6 w-6 accent-select"
            />
            Earn it again every {draft.requiredCount} {noun}
          </label>
        )}

        <IconField
          iconSvg={draft.iconSvg}
          iconPrompt={draft.iconPrompt}
          colour={draft.colour}
          level={2}
          context={{ name: draft.name, description: draft.description }}
          onIconChange={(iconSvg, iconPrompt) => set({ iconSvg, iconPrompt })}
          onColourChange={(colour) => set({ colour })}
          extra={
            <PlasticButton
              type="button"
              tone="ghost"
              size="sm"
              onClick={() => {
                playSound(REWARD_RECIPE.sound);
                setPreviewing(true);
              }}
            >
              Preview
            </PlasticButton>
          }
        />

        <div className="mt-auto flex flex-col gap-3 pt-2">
          <FormError message={error} />
          <div className="flex flex-wrap items-center gap-2.5">
            <PlasticButton type="submit" disabled={pending} className="min-w-[150px]">
              {pending ? "Saving…" : "Save reward"}
            </PlasticButton>
            <PlasticButton type="button" tone="ghost" onClick={onDone} disabled={pending}>
              Cancel
            </PlasticButton>
            {reward && (
              <PlasticButton type="button" tone="danger" className="ml-auto" onClick={() => setConfirming(true)} disabled={pending}>
                Delete reward
              </PlasticButton>
            )}
          </div>
        </div>
      </form>

      {previewing && (
        <CelebrationPreview
          title={draft.name || "Your reward"}
          recipe={REWARD_RECIPE}
          colour={draft.colour}
          level={2}
          iconSvg={draft.iconSvg}
          onClose={closePreview}
        />
      )}
      {confirming && reward && (
        <ConfirmDialog
          title="Delete this reward?"
          body={
            <>
              <strong className="text-ink">{reward.name}</strong> will stop counting. Rewards already earned stay in the log
              until you mark them delivered.
            </>
          }
          confirmLabel="Yes, delete it"
          pending={pending}
          onConfirm={archive}
          onCancel={() => setConfirming(false)}
        />
      )}
    </EditorPanel>
  );
}
