"use client";
/**
 * Which celebration plays: pick a saved one, or describe one and let Claude
 * design it. A generated celebration shows as "New: …" and can be previewed
 * straight away; it is stored (as a generated animation) only when the
 * badge or the levels are saved.
 */
import { useCallback, useState } from "react";
import type { Recipe } from "@/celebration/recipe";
import { playSound } from "@/celebration/sound";
import type { Level } from "@/domain/types";
import type { AnimationOption } from "@/server/queries/admin";
import { PlasticButton } from "@/components/ui/plastic";
import { CelebrationPreview } from "./CelebrationPreview";
import { Sparkle, Spinner } from "./IconField";
import { nameFromPrompt, requestGeneration } from "./generate";
import { Field, FormError, fieldClass, wellClass } from "./ui";

export const NEW_ANIMATION = "new";
export type GeneratedAnimation = { name: string; prompt: string; recipe: Recipe };

type Props = {
  label?: string;
  animations: AnimationOption[];
  /** A saved animation's id, NEW_ANIMATION for the generated one, or null. */
  value: string | null;
  generated: GeneratedAnimation | null;
  onChange: (value: string) => void;
  onGenerated: (generated: GeneratedAnimation) => void;
  preview: { title: string; colour: string; level: Level; iconSvg: string | null };
};

export function AnimationField({ label = "Animation", animations, value, generated, onChange, onGenerated, preview }: Props) {
  const [open, setOpen] = useState(false);
  const [prompt, setPrompt] = useState(generated?.prompt ?? "");
  const [designing, setDesigning] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = useCallback(() => setOpen(false), []);

  const recipe =
    value === NEW_ANIMATION ? (generated?.recipe ?? null) : (animations.find((a) => a.id === value)?.recipe ?? null);

  const generate = async () => {
    setDesigning(true);
    setError(null);
    const result = await requestGeneration<{ recipe: Recipe }>("/api/generate/animation", { prompt, level: preview.level });
    setDesigning(false);
    if (result.ok) onGenerated({ name: nameFromPrompt(prompt), prompt: prompt.trim(), recipe: result.value.recipe });
    else setError(result.message);
  };

  return (
    <div className={wellClass}>
      <Field label={label}>
        {(id) => (
          <select id={id} className={fieldClass} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
            {value === null && <option value="">Choose a celebration</option>}
            {generated && <option value={NEW_ANIMATION}>New: {generated.name}</option>}
            {([1, 2, 3] as const).map((level) => (
              <optgroup key={level} label={["Gentle", "Big", "Biggest"][level - 1]}>
                {animations
                  .filter((a) => a.levelHint === level)
                  .map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        )}
      </Field>
      <Field label="Describe the celebration">
        {(id) => (
          <input
            id={id}
            className={fieldClass}
            value={prompt}
            maxLength={200}
            placeholder="Sleepy stars, soft chime"
            autoComplete="off"
            onChange={(e) => setPrompt(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                if (prompt.trim() && !designing) void generate();
              }
            }}
          />
        )}
      </Field>
      <div className="grid grid-cols-2 gap-2.5">
        <PlasticButton type="button" size="sm" onClick={generate} disabled={!prompt.trim() || designing} aria-busy={designing}>
          {designing ? <Spinner /> : <Sparkle />}
          {designing ? "Designing…" : "Generate"}
        </PlasticButton>
        <PlasticButton
          type="button"
          tone="ghost"
          size="sm"
          disabled={!recipe}
          onClick={() => {
            if (recipe) playSound(recipe.sound);
            setOpen(true);
          }}
        >
          Preview
        </PlasticButton>
      </div>
      <FormError message={error} />
      {open && recipe && <CelebrationPreview recipe={recipe} onClose={close} {...preview} />}
    </div>
  );
}
