"use client";
/**
 * The six plastic colours plus "any colour you like". Swatches are real
 * radio inputs (arrow keys move between them); the custom swatch opens the
 * browser's colour picker. Sunshine gets a gentle warning, because every
 * icon is a white silhouette.
 */
import { useId, type CSSProperties } from "react";
import { PICKABLE, PLASTIC, isHexColour, plasticTriple } from "@/domain/colour";

const SWATCHES = PICKABLE.map((key) => ({ name: PLASTIC[key].name, base: PLASTIC[key].base }));

type Props = { value: string; onChange: (colour: string) => void; label?: string };

export function ColourPicker({ value, onChange, label = "Colour" }: Props) {
  const group = useId();
  const current = value.toUpperCase();
  const isPreset = SWATCHES.some((s) => s.base.toUpperCase() === current);
  const custom = isHexColour(value) ? value : PLASTIC.galaxy.base;

  return (
    <fieldset className="m-0 flex min-w-0 flex-col gap-2 border-0 p-0">
      <legend className="mb-2 p-0 text-[13px] font-extrabold text-soft-ink">{label}</legend>
      <div className="flex flex-wrap items-center gap-2.5">
        {SWATCHES.map((swatch) => (
          <Swatch
            key={swatch.base}
            name={group}
            label={swatch.name}
            colour={swatch.base}
            checked={swatch.base.toUpperCase() === current}
            onSelect={() => onChange(swatch.base)}
          />
        ))}
        <Swatch
          name={group}
          label="Custom colour"
          colour={custom}
          checked={!isPreset}
          onSelect={() => onChange(custom)}
          rainbow={isPreset}
        />
        <label className="ml-1 flex cursor-pointer items-center gap-2 rounded-xl border-2 border-line bg-white px-3 py-1.5 text-[14px] font-bold text-ink transition hover:border-select focus-within:border-select">
          <input
            type="color"
            aria-label="Choose a custom colour"
            value={custom.toLowerCase()}
            onChange={(e) => onChange(e.target.value.toUpperCase())}
            className="h-6 w-6 cursor-pointer appearance-none rounded-md border-0 bg-transparent p-0"
          />
          Custom
        </label>
      </div>
      {current === PLASTIC.sunshine.base.toUpperCase() && (
        <p role="note" className="m-0 text-[13px] font-bold text-[#8A5A00]">
          White icons are hard to see on yellow
        </p>
      )}
    </fieldset>
  );
}

type SwatchProps = {
  name: string;
  label: string;
  colour: string;
  checked: boolean;
  onSelect: () => void;
  rainbow?: boolean;
};

function Swatch({ name, label, colour, checked, onSelect, rainbow = false }: SwatchProps) {
  const triple = plasticTriple(colour);
  const style = rainbow
    ? { background: "conic-gradient(#E8212E, #FFC914, #1FB34A, #1A7BFF, #7B3FF2, #E8212E)" }
    : ({ "--a": triple.highlight, "--b": triple.base, "--c": triple.shadow } as CSSProperties);
  return (
    <label className="relative grid h-11 w-11 cursor-pointer place-items-center" title={label}>
      <input
        type="radio"
        name={name}
        aria-label={label}
        checked={checked}
        onChange={onSelect}
        className="peer absolute inset-0 cursor-pointer opacity-0"
      />
      <span
        aria-hidden
        className={`pointer-events-none h-9 w-9 rounded-full ${rainbow ? "" : "b"} transition duration-150 peer-hover:scale-110 peer-checked:scale-110 peer-checked:ring-4 peer-checked:ring-select peer-checked:ring-offset-2 peer-focus-visible:ring-4 peer-focus-visible:ring-select/60 peer-focus-visible:ring-offset-2`}
        style={{ ...style, ["--s" as string]: "36px", ["--d" as string]: "3px", ["--r" as string]: "50%" }}
      />
    </label>
  );
}
