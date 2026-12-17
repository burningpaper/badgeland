"use client";
/**
 * Which celebration plays when this badge is collected, with a Preview.
 * Until generation arrives, the list is the prebuilt celebrations (plus any
 * generated ones already saved).
 */
import { useCallback, useState } from "react";
import type { Level } from "@/domain/types";
import type { AnimationOption } from "@/server/queries/admin";
import { playSound } from "@/celebration/sound";
import { PlasticButton } from "@/components/ui/plastic";
import { CelebrationPreview } from "./CelebrationPreview";
import { Field, fieldClass, wellClass } from "./ui";

type Props = {
  label?: string;
  animations: AnimationOption[];
  value: string | null;
  onChange: (animationId: string) => void;
  preview: { title: string; colour: string; level: Level; iconSvg: string | null };
};

export function AnimationField({ label = "Animation", animations, value, onChange, preview }: Props) {
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
  const chosen = animations.find((a) => a.id === value) ?? null;

  return (
    <div className={wellClass}>
      <Field label={label}>
        {(id) => (
          <select id={id} className={fieldClass} value={value ?? ""} onChange={(e) => onChange(e.target.value)}>
            {value === null && <option value="">Choose a celebration</option>}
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
      <PlasticButton type="button" tone="ghost" size="sm" disabled={!chosen} onClick={() => {
          if (chosen) playSound(chosen.recipe.sound);
          setOpen(true);
        }}>
        Preview
      </PlasticButton>
      {open && chosen && <CelebrationPreview recipe={chosen.recipe} onClose={close} {...preview} />}
    </div>
  );
}
