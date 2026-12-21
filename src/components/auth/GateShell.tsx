/**
 * The light "Grown-ups only" frame shared by sign-in, pairing and first-run
 * setup: a padlock, a big friendly title, one line of explanation, then
 * whatever the step needs (usually the keypad).
 */
import Link from "next/link";
import type { ReactNode } from "react";

type GateShellProps = {
  title: string;
  subtitle: string;
  children: ReactNode;
  back?: { href: string; label: string };
};

export function GateShell({ title, subtitle, children, back }: GateShellProps) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-ground px-6 pt-[calc(40px+var(--safe-top))] pb-[calc(40px+var(--safe-bottom))] text-ink">
      <svg
        aria-hidden
        width="40"
        height="40"
        viewBox="0 0 24 24"
        fill="none"
        stroke="#3D4AD9"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" />
        <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
      </svg>
      <h1 className="rise m-0 text-center font-display text-[38px] font-extrabold leading-tight">{title}</h1>
      <p className="rise m-0 max-w-md text-center text-[18px] font-semibold text-soft-ink [animation-delay:60ms]">{subtitle}</p>
      <div className="rise mt-2 w-full [animation-delay:120ms]">{children}</div>
      {back && (
        <Link
          href={back.href}
          className="mt-3 rounded-lg px-3 py-2 text-[17px] font-extrabold text-select underline-offset-4 hover:underline"
        >
          {back.label}
        </Link>
      )}
    </main>
  );
}
