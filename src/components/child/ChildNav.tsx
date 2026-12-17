"use client";
/** The child's header: the Badgeworld logo, three big pills, and the Grown-ups door. */
import Link from "next/link";
import { usePathname } from "next/navigation";
import { pillStyle } from "@/components/ui/plastic";

const LINKS = [
  { href: "/", label: "Progress" },
  { href: "/badges", label: "My badges" },
  { href: "/rewards", label: "Rewards" },
];

export function ChildNav() {
  const pathname = usePathname();
  return (
    <header className="flex flex-wrap items-center gap-x-4 gap-y-3 lg:gap-x-7">
      <div className="font-display text-[32px] font-extrabold text-sunshine [text-shadow:0_3px_1px_#C24E00]">
        Badgeworld
      </div>
      <nav aria-label="Badgeworld" className="order-3 flex w-full gap-1.5 sm:order-none sm:w-auto sm:grow lg:gap-2.5">
        {LINKS.map((link) => {
          const active = link.href === "/" ? pathname === "/" : pathname.startsWith(link.href);
          const pill = pillStyle(active, true);
          return (
            <Link
              key={link.href}
              href={link.href}
              aria-current={active ? "page" : undefined}
              className={`${pill.className} px-4 text-[20px] max-sm:text-[17px] lg:px-6`}
              style={pill.style}
            >
              {link.label}
            </Link>
          );
        })}
      </nav>
      <Link
        href="/parent/login"
        className="ml-auto flex items-center gap-2 rounded-full border-2 border-outline px-4 py-[11px] text-[15px] font-bold text-white transition hover:border-soft hover:bg-white/5 sm:ml-0"
      >
        <svg aria-hidden width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="4.5" y="10.5" width="15" height="10.5" rx="2.5" />
          <path d="M8 10.5V7.5a4 4 0 0 1 8 0v3" />
        </svg>
        Grown-ups
      </Link>
    </header>
  );
}
