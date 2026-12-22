"use client";
/**
 * The Levels panel: how many badges it takes to step up, per category, a
 * forecast for whichever category is being edited, and the two level-up
 * celebrations. One Save button stores it all; the server then levels up
 * straight away if a lowered count is already met.
 */
import { useState, useTransition } from "react";
import { levelForecast } from "@/domain/copy";
import type { AdminCategory, AnimationOption, LevelCelebrationView } from "@/server/queries/admin";
import { saveLevelsAction } from "@/app/parent/(authed)/admin/actions";
import { SEED_ICONS } from "@/components/badge/icons";
import { Eyebrow, PlasticButton } from "@/components/ui/plastic";
import { AnimationField, NEW_ANIMATION, type GeneratedAnimation } from "./AnimationField";
import { FormError, fieldClass, labelClass } from "./ui";

type Props = { categories: AdminCategory[]; celebrations: LevelCelebrationView[]; animations: AnimationOption[] };
type Counts = Record<string, { l1ToL2: string; l2ToL3: string }>;

// On a phone the heading row is hidden (each category name takes a line of its
// own), so every input carries the short label above it instead.
const COLUMNS = [
  { key: "l1ToL2", label: "Level 1 badges for a Level 2", short: "Level 1s for a Level 2" },
  { key: "l2ToL3", label: "Level 2 badges for a Level 3", short: "Level 2s for a Level 3" },
] as const;

export function LevelsPanel({ categories, celebrations, animations }: Props) {
  const [counts, setCounts] = useState<Counts>(() =>
    Object.fromEntries(categories.map((c) => [c.id, { l1ToL2: String(c.l1ToL2 ?? ""), l2ToL3: String(c.l2ToL3 ?? "") }])),
  );
  const [chosen, setChosen] = useState<Record<2 | 3, string | null>>(() => ({
    2: celebrations.find((c) => c.level === 2)?.animationId ?? null,
    3: celebrations.find((c) => c.level === 3)?.animationId ?? null,
  }));
  const [generated, setGenerated] = useState<Record<2 | 3, GeneratedAnimation | null>>({ 2: null, 3: null });
  const [focusedId, setFocusedId] = useState(categories[0]?.id ?? null);
  const [message, setMessage] = useState<{ tone: "done" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  const focused = categories.find((c) => c.id === focusedId) ?? categories[0];
  const forecast = focused ? forecastFor(focused, counts[focused.id]) : null;

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    setMessage(null);
    const levels = categories.map((c) => ({
      categoryId: c.id,
      l1ToL2: Number(counts[c.id].l1ToL2),
      l2ToL3: Number(counts[c.id].l2ToL3),
    }));
    type Pick = { level: 2 | 3; animationId: string } | { level: 2 | 3; newAnimation: GeneratedAnimation };
    const picks = ([2, 3] as const).flatMap((level): Pick[] => {
      const choice = chosen[level];
      if (choice === NEW_ANIMATION && generated[level]) return [{ level, newAnimation: generated[level] }];
      return choice && choice !== NEW_ANIMATION ? [{ level, animationId: choice }] : [];
    });
    startTransition(async () => {
      const result = await saveLevelsAction(levels, picks);
      setMessage(result.ok ? { tone: "done", text: "Saved. Any level-ups now due have been made." } : { tone: "error", text: result.message });
    });
  };

  return (
    <form onSubmit={save} className="flex flex-col gap-4" noValidate>
      <p className="m-0 text-[16px] font-semibold text-soft-ink">
        How many badges it takes to step up, set per category. Level 1 badges are swapped for a Level 2 when you have
        enough. They still count toward rewards.
      </p>

      {categories.length === 0 ? (
        <p className="m-0 text-[16px] font-bold text-soft-ink">Add a category to set its levels.</p>
      ) : (
        <div className="flex flex-col gap-2.5">
          <div className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)] items-end gap-3 max-sm:hidden">
            <span />
            {COLUMNS.map((col) => (
              <span key={col.key} className={labelClass}>
                {col.label}
              </span>
            ))}
          </div>
          {categories.map((c) => (
            <div key={c.id} className="grid grid-cols-2 items-center gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)]">
              <span className="col-span-2 flex items-center gap-2.5 text-[18px] font-extrabold sm:col-span-1">
                <span aria-hidden className="h-4 w-4 shrink-0 rounded-full" style={{ background: c.colour }} />
                {c.name}
              </span>
              {COLUMNS.map((col) => (
                <label key={col.key} className="flex flex-col gap-1">
                  <span aria-hidden className="text-[13px] font-bold text-soft-ink sm:hidden">
                    {col.short}
                  </span>
                  <input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={50}
                    aria-label={`${c.name}: ${col.label}`}
                    className={fieldClass}
                    value={counts[c.id][col.key]}
                    onFocus={() => setFocusedId(c.id)}
                    onChange={(e) => {
                      setFocusedId(c.id);
                      setCounts((all) => ({ ...all, [c.id]: { ...all[c.id], [col.key]: e.target.value } }));
                    }}
                  />
                </label>
              ))}
            </div>
          ))}
          {forecast && (
            <p aria-live="polite" className="m-0 rounded-xl bg-well px-3.5 py-3 text-[14px] font-semibold text-soft-ink">
              {forecast}
            </p>
          )}
        </div>
      )}

      <Eyebrow className="mt-2 text-soft-ink">Level-up celebrations</Eyebrow>
      <div className="grid gap-3 sm:grid-cols-2">
        {([2, 3] as const).map((level) => (
          <AnimationField
            key={level}
            label={`Level ${level} celebration`}
            animations={animations}
            value={chosen[level]}
            generated={generated[level]}
            onChange={(id) => setChosen((c) => ({ ...c, [level]: id }))}
            onGenerated={(g) => {
              setGenerated((all) => ({ ...all, [level]: g }));
              setChosen((c) => ({ ...c, [level]: NEW_ANIMATION }));
            }}
            preview={{
              title: `A Level ${level} badge!`,
              colour: focused?.colour ?? "#7B3FF2",
              level,
              iconSvg: SEED_ICONS.star,
            }}
          />
        ))}
      </div>

      {message?.tone === "error" && <FormError message={message.text} />}
      {message?.tone === "done" && (
        <p role="status" className="rise m-0 text-[15px] font-bold text-success">
          {message.text}
        </p>
      )}
      <PlasticButton type="submit" disabled={pending || categories.length === 0} className="self-start">
        {pending ? "Saving…" : "Save changes"}
      </PlasticButton>
    </form>
  );
}

function forecastFor(category: AdminCategory, counts: { l1ToL2: string; l2ToL3: string }): string | null {
  const l1ToL2 = Number(counts.l1ToL2);
  const l2ToL3 = Number(counts.l2ToL3);
  if (!(l1ToL2 >= 1 && l2ToL3 >= 1)) return null;
  return levelForecast(category.name, category.recentPerDay, l1ToL2, l2ToL3);
}
