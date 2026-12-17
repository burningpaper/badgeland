"use client";
/**
 * The badge's look: a live preview, its colour and its icon. The parent
 * describes an icon and Claude draws it (Generate, or Try again for another
 * take); the result shows in the preview straight away and is stored only
 * when the badge is saved. The starter icons stay available underneath.
 */
import { useState, type ReactNode } from "react";
import type { Level } from "@/domain/types";
import { Badge } from "@/components/badge/Badge";
import { SEED_ICONS, SEED_ICON_KEYS } from "@/components/badge/icons";
import { PlasticButton } from "@/components/ui/plastic";
import { ColourPicker } from "./ColourPicker";
import { requestGeneration } from "./generate";
import { Field, FormError, fieldClass, labelClass, wellClass } from "./ui";

type Props = {
  iconSvg: string | null;
  iconPrompt: string | null;
  colour: string;
  level: Level;
  /** What the icon is for, so Claude can draw something that fits. */
  context: { name: string; description: string };
  onIconChange: (svg: string, prompt: string | null) => void;
  onColourChange: (colour: string) => void;
  extra?: ReactNode;
};

const PICKABLE_ICONS = SEED_ICON_KEYS.filter((key) => key !== "lock");

export function IconField({ iconSvg, iconPrompt, colour, level, context, onIconChange, onColourChange, extra }: Props) {
  const [prompt, setPrompt] = useState(iconPrompt ?? "");
  const [drawing, setDrawing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const hasGenerated = iconPrompt !== null;

  const generate = async () => {
    setDrawing(true);
    setError(null);
    const result = await requestGeneration<{ svg: string }>("/api/generate/icon", { ...context, prompt });
    setDrawing(false);
    if (result.ok) onIconChange(result.value.svg, prompt.trim());
    else setError(result.message);
  };

  return (
    <div className={wellClass}>
      <div className="flex items-start gap-4">
        <Badge
          level={level}
          colour={colour}
          iconSvg={iconSvg}
          size={84}
          className={`shrink-0 transition-[background] duration-300 ${drawing ? "animate-pulse" : ""}`}
        />
        <Field label="Icon: describe it" className="grow">
          {(id) => (
            <input
              id={id}
              className={fieldClass}
              value={prompt}
              maxLength={200}
              placeholder="A ringed planet with stars"
              autoComplete="off"
              onChange={(e) => setPrompt(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  if (prompt.trim() && !drawing) void generate();
                }
              }}
            />
          )}
        </Field>
      </div>
      <div className="grid grid-cols-2 gap-2.5">
        <PlasticButton type="button" size="sm" onClick={generate} disabled={!prompt.trim() || drawing} aria-busy={drawing}>
          {drawing ? <Spinner /> : <Sparkle />}
          {drawing ? "Drawing…" : "Generate"}
        </PlasticButton>
        <PlasticButton type="button" tone="ghost" size="sm" onClick={generate} disabled={!hasGenerated || !prompt.trim() || drawing}>
          Try again
        </PlasticButton>
      </div>
      <FormError message={error} />

      <ColourPicker value={colour} onChange={onColourChange} />
      <fieldset className="m-0 border-0 p-0">
        <legend className={`${labelClass} mb-2 p-0`}>Or pick a starter icon</legend>
        <div className="grid grid-cols-[repeat(auto-fill,minmax(44px,1fr))] gap-2">
          {PICKABLE_ICONS.map((key) => {
            const chosen = SEED_ICONS[key] === iconSvg;
            return (
              <label key={key} className="relative cursor-pointer" title={key}>
                <input
                  type="radio"
                  name="badge-icon"
                  aria-label={`${key} icon`}
                  checked={chosen}
                  onChange={() => onIconChange(SEED_ICONS[key], null)}
                  className="peer absolute inset-0 cursor-pointer opacity-0"
                />
                <span className="pointer-events-none grid aspect-square place-items-center rounded-xl border-2 border-transparent bg-white transition duration-150 peer-hover:-translate-y-0.5 peer-checked:border-select peer-checked:bg-select-tint peer-focus-visible:ring-4 peer-focus-visible:ring-select/40">
                  <Badge level={level} colour={colour} iconSvg={SEED_ICONS[key]} size={36} />
                </span>
              </label>
            );
          })}
        </div>
      </fieldset>
      {extra}
    </div>
  );
}

export function Sparkle() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="h-[18px] w-[18px]" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
      <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />
      <path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" />
    </svg>
  );
}

export function Spinner() {
  return <span aria-hidden className="h-4 w-4 animate-spin rounded-full border-[3px] border-current border-r-transparent" />;
}
