"use client";
/**
 * The badge's look: a live preview, its colour and its icon. Icons are white
 * silhouettes; until generation arrives the parent picks one of the starter
 * set. `extra` lets a caller add buttons (such as Preview) under the icons.
 */
import type { ReactNode } from "react";
import type { Level } from "@/domain/types";
import { Badge } from "@/components/badge/Badge";
import { SEED_ICONS, SEED_ICON_KEYS } from "@/components/badge/icons";
import { ColourPicker } from "./ColourPicker";
import { labelClass, wellClass } from "./ui";

type Props = {
  iconSvg: string | null;
  colour: string;
  level: Level;
  onIconChange: (svg: string) => void;
  onColourChange: (colour: string) => void;
  extra?: ReactNode;
};

const PICKABLE_ICONS = SEED_ICON_KEYS.filter((key) => key !== "lock");

export function IconField({ iconSvg, colour, level, onIconChange, onColourChange, extra }: Props) {
  return (
    <div className={wellClass}>
      <div className="flex items-start gap-4">
        <Badge level={level} colour={colour} iconSvg={iconSvg} size={84} className="shrink-0 transition-[background] duration-300" />
        <ColourPicker value={colour} onChange={onColourChange} />
      </div>
      <fieldset className="m-0 border-0 p-0">
        <legend className={`${labelClass} mb-2 p-0`}>Icon</legend>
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
                  onChange={() => onIconChange(SEED_ICONS[key])}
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
