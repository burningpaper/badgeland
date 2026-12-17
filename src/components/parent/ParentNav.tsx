"use client";
/** The grown-up header: brand, the three sections, and Lock and exit. Inside admin, the admin header instead. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { lockAction } from "@/app/auth-actions";
import { AdminNav } from "@/components/admin/AdminNav";

const LINKS = [
  { href: "/parent", label: "Award a badge", match: (p: string) => p === "/parent" },
  { href: "/parent/log", label: "Rewards and log", match: (p: string) => p.startsWith("/parent/log") },
  { href: "/parent/admin/badges", label: "Admin tool", match: (p: string) => p.startsWith("/parent/admin") },
];

export function ParentNav() {
  const pathname = usePathname();
  if (pathname.startsWith("/parent/admin")) return <AdminNav />;
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <div className="font-display text-[24px] font-extrabold">
        Badgeworld{" "}
        <span className="rounded-full bg-select-tint px-2.5 py-1 align-middle font-sans text-[14px] font-extrabold text-select">
          Grown-ups
        </span>
      </div>
      <nav aria-label="Grown-up sections" className="order-3 -mx-1 flex w-full gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] md:order-none md:mx-0 md:w-auto md:grow md:px-0">
        {LINKS.map((link) => {
          const active = link.match(pathname);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`shrink-0 rounded-xl px-[18px] py-[11px] text-[16px] font-extrabold transition-colors duration-150 ${
                active ? "bg-ink text-white" : "text-soft-ink hover:bg-select-tint hover:text-ink"
              }`}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      <form action={lockAction} className="ml-auto md:ml-0">
        <button
          type="submit"
          className="rounded-xl border-2 border-line px-3.5 py-2 text-[15px] font-extrabold text-ink transition hover:border-ink active:scale-[0.98] sm:px-[18px] sm:py-[11px] sm:text-[16px]"
        >
          Lock<span className="max-sm:hidden"> and exit</span>
        </button>
      </form>
    </header>
  );
}
