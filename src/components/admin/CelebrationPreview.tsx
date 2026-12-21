"use client";
/**
 * Plays a celebration exactly as the child will see it, inside a modal on
 * the night sky. "Play again" remounts the celebration so it restarts.
 * Sound plays from the tap itself (iPad Safari only allows audio from a
 * gesture), so whoever opens the preview calls `playSound` in its click.
 */
import { useEffect, useId, useRef, useState } from "react";
import { Celebration } from "@/celebration/Celebration";
import { playSound } from "@/celebration/sound";
import type { Recipe } from "@/celebration/recipe";
import type { Level } from "@/domain/types";
import { Badge } from "@/components/badge/Badge";
import { PlasticButton } from "@/components/ui/plastic";
import { Modal } from "./ui";

type Props = {
  title: string;
  recipe: Recipe;
  colour: string;
  level: Level;
  iconSvg: string | null;
  onClose: () => void;
};

export function CelebrationPreview({
  title,
  recipe,
  colour,
  level,
  iconSvg,
  onClose,
}: Props) {
  const [run, setRun] = useState(0);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <Modal>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="night-sky theme-dark fixed inset-0 z-50 flex flex-col items-center justify-center gap-6 overflow-hidden px-6 pt-[calc(0px+var(--safe-top))] pb-[calc(0px+var(--safe-bottom))] text-center"
      >
        <div className="relative z-20 text-[15px] font-extrabold tracking-[.08em] text-sunshine uppercase">
          Preview
        </div>
        <div key={run} className="my-6">
          <Celebration recipe={recipe} colour={colour} level={level} size={200}>
            <Badge level={level} colour={colour} iconSvg={iconSvg} size={200} />
          </Celebration>
        </div>
        <h2
          id={titleId}
          className="relative z-20 m-0 font-display text-[34px] leading-tight font-extrabold text-white"
        >
          {title}
        </h2>
        <div className="relative z-20 flex gap-3">
          <PlasticButton
            onDark
            tone="sunshine"
            className="text-[19px]"
            onClick={() => {
              playSound(recipe.sound);
              setRun((n) => n + 1);
            }}
          >
            Play again
          </PlasticButton>
          <PlasticButton ref={closeRef} onDark tone="rocket" onClick={onClose} className="text-[19px]">
            Close
          </PlasticButton>
        </div>
      </div>
    </Modal>
  );
}
