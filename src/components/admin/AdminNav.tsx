"use client";
/** The admin header: brand with the Admin tag, the three admin sections, and the way back. */
import Link from "next/link";
import { usePathname } from "next/navigation";

const LINKS = [
  { href: "/parent/admin/badges", label: "Badges" },
  { href: "/parent/admin/categories", label: "Categories and levels" },
  { href: "/parent/admin/rewards", label: "Rewards" },
];

export function AdminNav() {
  const pathname = usePathname();
  return (
    <header className="flex flex-wrap items-center gap-x-6 gap-y-3">
      <div className="font-display text-[24px] font-extrabold">
        Badgeworld{" "}
        <span className="rounded-full bg-[#FDE3D3] px-2.5 py-1 align-middle font-sans text-[14px] font-extrabold text-[#A34A0B]">
          Admin
        </span>
      </div>
      <nav aria-label="Admin sections" className="order-3 -mx-1 flex w-full gap-1.5 overflow-x-auto px-1 [scrollbar-width:none] md:order-none md:mx-0 md:w-auto md:grow md:px-0">
        {LINKS.map((link) => {
          const active = pathname.startsWith(link.href);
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
      <Link
        href="/parent"
        className="ml-auto rounded-xl border-2 border-line bg-white px-3.5 py-2 text-[15px] font-extrabold text-ink transition hover:border-ink active:scale-[0.98] sm:px-[18px] sm:py-[11px] sm:text-[16px] md:ml-0"
      >
        Back<span className="max-sm:hidden"> to parent view</span>
      </Link>
    </header>
  );
}
