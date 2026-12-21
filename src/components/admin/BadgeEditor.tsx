"use client";
/**
 * Create or edit one badge. Everything the parent sees maps one-to-one onto
 * the service's BadgeInput; the server does the real validation and answers
 * with a sentence we show above the buttons.
 *
 * Two locks mirror the service's rules so the form never offers a change the
 * server will refuse: an earned badge keeps its level and category, and a
 * level-up badge (made automatically by its category) can only be restyled.
 */
import { useState, useTransition } from "react";
import type { BadgeKind, Level } from "@/domain/types";
import type { AdminBadge, AnimationOption } from "@/server/queries/admin";
import { archiveBadgeAction, saveBadgeAction } from "@/app/parent/(authed)/admin/actions";
import { SEED_ICONS } from "@/components/badge/icons";
import { PlasticButton } from "@/components/ui/plastic";
import { AnimationField, NEW_ANIMATION, type GeneratedAnimation } from "./AnimationField";
import { IconField } from "./IconField";
import { ConfirmDialog, EditorPanel, Field, FormError, PanelTitle, fieldClass, labelClass } from "./ui";

type CategoryOption = { id: string; name: string; colour: string };

type Props = {
  badge: AdminBadge | null;
  categories: CategoryOption[];
  animations: AnimationOption[];
  onSaved: (badgeId: string) => void;
  onDone: () => void;
};

type Draft = {
  name: string;
  description: string;
  categoryId: string;
  level: Level;
  colour: string;
  iconSvg: string | null;
  iconPrompt: string | null;
  /** A saved animation's id, NEW_ANIMATION for `generated`, or null. */
  animationId: string | null;
  generated: GeneratedAnimation | null;
  kind: BadgeKind;
  dailyLimit: number;
};

const defaultAnimation = (animations: AnimationOption[], level: Level) =>
  animations.find((a) => a.levelHint === level)?.id ?? null;

function draftFrom(badge: AdminBadge | null, categories: CategoryOption[], animations: AnimationOption[]): Draft {
  if (badge) {
    return { ...badge, dailyLimit: badge.dailyLimit ?? 1, generated: null };
  }
  const category = categories[0];
  return {
    name: "",
    description: "",
    categoryId: category?.id ?? "",
    level: 1,
    colour: category?.colour ?? "#7B3FF2",
    iconSvg: SEED_ICONS.star,
    iconPrompt: null,
    animationId: defaultAnimation(animations, 1),
    generated: null,
    kind: "daily",
    dailyLimit: 1,
  };
}

export function BadgeEditor({ badge, categories, animations, onSaved, onDone }: Props) {
  const [draft, setDraft] = useState(() => draftFrom(badge, categories, animations));
  const [colourTouched, setColourTouched] = useState(badge !== null);
  const [animationTouched, setAnimationTouched] = useState(badge !== null);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  const isRollup = badge?.isRollup ?? false;
  const placementLocked = isRollup || (badge?.earned ?? false);
  const set = (patch: Partial<Draft>) => setDraft((d) => ({ ...d, ...patch }));

  const chooseCategory = (categoryId: string) => {
    const category = categories.find((c) => c.id === categoryId);
    set({ categoryId, ...(colourTouched || !category ? {} : { colour: category.colour }) });
  };
  const chooseLevel = (level: Level) =>
    set({ level, ...(animationTouched ? {} : { animationId: defaultAnimation(animations, level) }) });

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    const usesGenerated = draft.animationId === NEW_ANIMATION;
    const input = {
      ...(badge ? { id: badge.id } : {}),
      name: draft.name,
      description: draft.description,
      categoryId: draft.categoryId,
      level: draft.level,
      colour: draft.colour,
      iconSvg: draft.iconSvg,
      iconPrompt: draft.iconPrompt,
      animationId: usesGenerated ? null : draft.animationId,
      kind: draft.kind,
      dailyLimit: draft.kind === "daily" ? draft.dailyLimit : null,
    };
    startTransition(async () => {
      const result = await saveBadgeAction(input, usesGenerated ? draft.generated : null);
      if (result.ok) onSaved(result.id);
      else setError(result.message);
    });
  };

  const archive = () =>
    startTransition(async () => {
      const result = await archiveBadgeAction(badge!.id);
      setConfirming(false);
      if (result.ok) onDone();
      else setError(result.message);
    });

  return (
    <EditorPanel aria-labelledby="badge-editor-title" className="rise">
      <form onSubmit={save} className="flex grow flex-col gap-4" noValidate>
        <PanelTitle id="badge-editor-title">{badge ? "Edit badge" : "New badge"}</PanelTitle>
        {isRollup && (
          <p className="m-0 rounded-xl bg-select-tint px-3.5 py-2.5 text-[14px] font-bold text-select">
            This level-up badge is awarded automatically. You can change how it looks.
          </p>
        )}

        <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
          <div className="flex min-w-0 flex-col gap-4">
            <Field label="Name">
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
            <div className="grid grid-cols-2 gap-3">
              <Field label="Category">
                {(id) => (
                  <select
                    id={id}
                    className={fieldClass}
                    value={draft.categoryId}
                    disabled={placementLocked}
                    onChange={(e) => chooseCategory(e.target.value)}
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
              <Field label="Level">
                {(id) => (
                  <select
                    id={id}
                    className={fieldClass}
                    value={draft.level}
                    disabled={placementLocked}
                    onChange={(e) => chooseLevel(Number(e.target.value) as Level)}
                  >
                    {[1, 2, 3].map((n) => (
                      <option key={n} value={n}>
                        Level {n}
                      </option>
                    ))}
                  </select>
                )}
              </Field>
            </div>
            {badge?.earned && !isRollup && (
              <p className="-mt-2 m-0 text-[13px] font-semibold text-soft-ink">
                Level and category are fixed once a badge has been earned.
              </p>
            )}
            <Field label="How you earn this">
              {(id) => (
                <textarea
                  id={id}
                  rows={3}
                  maxLength={200}
                  className={`${fieldClass} resize-none py-3`}
                  value={draft.description}
                  onChange={(e) => set({ description: e.target.value })}
                />
              )}
            </Field>
            {!isRollup && <BadgeType draft={draft} onChange={set} />}
          </div>

          <div className="flex min-w-0 flex-col gap-3">
            <IconField
              iconSvg={draft.iconSvg}
              iconPrompt={draft.iconPrompt}
              colour={draft.colour}
              level={draft.level}
              context={{ name: draft.name, description: draft.description }}
              onIconChange={(iconSvg, iconPrompt) => set({ iconSvg, iconPrompt })}
              onColourChange={(colour) => {
                setColourTouched(true);
                set({ colour });
              }}
            />
            <AnimationField
              animations={animations}
              value={draft.animationId}
              generated={draft.generated}
              onChange={(animationId) => {
                setAnimationTouched(true);
                set({ animationId });
              }}
              onGenerated={(generated) => {
                setAnimationTouched(true);
                set({ generated, animationId: NEW_ANIMATION });
              }}
              preview={{ title: draft.name || "Your badge", colour: draft.colour, level: draft.level, iconSvg: draft.iconSvg }}
            />
          </div>
        </div>

        <div className="mt-auto flex flex-col gap-3 pt-2">
          <FormError message={error} />
          <div className="flex flex-wrap items-center gap-2.5">
            <PlasticButton type="submit" disabled={pending} className="min-w-[150px]">
              {pending ? "Saving…" : "Save badge"}
            </PlasticButton>
            <PlasticButton type="button" tone="ghost" onClick={onDone} disabled={pending}>
              Cancel
            </PlasticButton>
            {badge && !isRollup && (
              <PlasticButton type="button" tone="danger" className="ml-auto" onClick={() => setConfirming(true)} disabled={pending}>
                Delete badge
              </PlasticButton>
            )}
          </div>
        </div>
      </form>

      {confirming && badge && (
        <ConfirmDialog
          title="Delete this badge?"
          body={
            <>
              <strong className="text-ink">{badge.name}</strong> will disappear from the award screen. Any your child has
              already earned stay in their collection and keep counting toward rewards.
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

function BadgeType({ draft, onChange }: { draft: Draft; onChange: (patch: Partial<Draft>) => void }) {
  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className={`${labelClass} mb-1.5 p-0`}>Badge type</legend>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex cursor-pointer items-center gap-3 text-[17px] font-bold">
          <input
            type="radio"
            name="badge-kind"
            checked={draft.kind === "daily"}
            onChange={() => onChange({ kind: "daily" })}
            className="h-6 w-6 accent-select"
          />
          Daily, up to
        </label>
        <input
          type="number"
          inputMode="numeric"
          aria-label="Times a day"
          min={1}
          max={10}
          className={`${fieldClass.replace("w-full", "w-20")} text-center`}
          value={draft.dailyLimit}
          disabled={draft.kind !== "daily"}
          onChange={(e) => onChange({ dailyLimit: Number(e.target.value) })}
        />
        <span className="text-[17px] font-bold">a day</span>
      </div>
      <label className="flex cursor-pointer items-center gap-3 text-[17px] font-bold">
        <input
          type="radio"
          name="badge-kind"
          checked={draft.kind === "perennial"}
          onChange={() => onChange({ kind: "perennial" })}
          className="h-6 w-6 accent-select"
        />
        Anytime, no daily limit
      </label>
      <label className="flex cursor-pointer items-start gap-3 text-[17px] font-bold">
        <input
          type="radio"
          name="badge-kind"
          checked={draft.kind === "once"}
          onChange={() => onChange({ kind: "once" })}
          className="mt-0.5 h-6 w-6 shrink-0 accent-select"
        />
        <span>
          One time only
          <span className="block text-[13px] font-semibold text-soft-ink">
            For special occasions. It leaves the award screen once it&apos;s been given.
          </span>
        </span>
      </label>
    </fieldset>
  );
}
