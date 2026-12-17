"use client";
/**
 * The "Grown-ups only" keypad from the design: five dots, a 3×4 grid of big
 * keys, Clear and Delete. It hands the finished code to `onComplete` as soon
 * as the fifth digit lands — no separate Unlock button to find. To start again
 * after a failed try, remount it with a new `key`.
 */
import { useCallback, useEffect, useRef, useState } from "react";

const LENGTH = 5;
const KEYS = ["1", "2", "3", "4", "5", "6", "7", "8", "9", "Clear", "0", "Delete"];

type PasscodePadProps = {
  onComplete: (code: string) => void;
  error?: string | null;
  disabled?: boolean;
};

export function PasscodePad({ onComplete, error, disabled = false }: PasscodePadProps) {
  const [digits, setDigits] = useState("");
  // Taps can arrive faster than renders; the ref always holds the latest code.
  const latest = useRef("");

  const press = useCallback(
    (key: string) => {
      if (disabled) return;
      const current = latest.current;
      let next = current;
      if (key === "Clear") next = "";
      else if (key === "Delete" || key === "Backspace") next = current.slice(0, -1);
      else if (/^\d$/.test(key) && current.length < LENGTH) next = current + key;
      if (next === current) return;
      latest.current = next;
      setDigits(next);
      if (next.length === LENGTH) onComplete(next);
    },
    [disabled, onComplete],
  );

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.metaKey || event.ctrlKey || event.altKey) return;
      if (/^\d$/.test(event.key) || event.key === "Backspace") press(event.key);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [press]);

  return (
    <div className="flex flex-col items-center gap-4">
      <div role="img" aria-label={`${digits.length} of ${LENGTH} digits entered`} className="my-1 flex gap-4">
        {Array.from({ length: LENGTH }, (_, i) => (
          <span
            key={i}
            className={`size-[22px] rounded-full border-[3px] border-select transition-colors duration-150 ${
              i < digits.length ? "bg-select" : "bg-transparent"
            }`}
          />
        ))}
      </div>
      <p role="alert" className="min-h-6 text-center text-[16px] font-bold text-danger">
        {error ?? ""}
      </p>
      <div className="grid w-[330px] max-w-full grid-cols-3 gap-3.5">
        {KEYS.map((key) => {
          const word = key.length > 1;
          return (
            <button
              key={key}
              type="button"
              aria-label={word ? key : `Digit ${key}`}
              disabled={disabled}
              onClick={() => press(key)}
              className={
                word
                  ? "h-[74px] rounded-[22px] font-display text-[17px] font-extrabold text-ink transition hover:bg-white/70 active:scale-95 disabled:opacity-40"
                  : "h-[74px] rounded-[22px] bg-white font-display text-[34px] font-extrabold text-ink shadow-[0_2px_0_#D5D8EC] transition hover:-translate-y-0.5 hover:shadow-[0_4px_0_#D5D8EC] active:translate-y-0.5 active:shadow-none disabled:opacity-40"
              }
            >
              {key}
            </button>
          );
        })}
      </div>
    </div>
  );
}
