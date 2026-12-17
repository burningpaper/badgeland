/** Small pieces shared by the child screens. */
import type { ReactNode } from "react";

export function ChildTitle({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h1 className={`title-shadow m-0 font-display text-[44px] leading-[1.05] font-extrabold max-sm:text-[36px] ${className ?? ""}`}>
      {children}
    </h1>
  );
}

export function SectionLabel({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <h2 className={`m-0 text-[15px] font-extrabold tracking-[.06em] text-soft uppercase ${className ?? ""}`}>{children}</h2>
  );
}

/** A friendly message for an empty screen. */
export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="panel m-0 px-6 py-8 text-center text-[18px] font-bold text-soft">{children}</p>;
}

/** White tick on a green badge, for delivered rewards. */
export const TICK_ICON =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path d="M24 52 L42 70 L78 32" fill="none" stroke="#fff" stroke-width="14" stroke-linecap="round" stroke-linejoin="round"/></svg>';
