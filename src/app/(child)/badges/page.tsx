import type { Metadata } from "next";
import Link from "next/link";
import { requestDb } from "@/auth/guards";
import { ensureSettings } from "@/db/client";
import { categories as categoriesTable } from "@/db/schema";
import { asc, isNull } from "drizzle-orm";
import { Badge } from "@/components/badge/Badge";
import { ChildTitle, EmptyNote } from "@/components/child/bits";
import { Panel, pillStyle } from "@/components/ui/plastic";
import { plasticTriple } from "@/domain/colour";
import { getChildBadges } from "@/server/queries/child";

export const metadata: Metadata = { title: "My badges · Badgeworld" };

export default async function MyBadgesPage({ searchParams }: { searchParams: Promise<{ category?: string }> }) {
  const db = await requestDb();
  await ensureSettings(db);
  const { category } = await searchParams;
  const cats = await db
    .select({ id: categoriesTable.id, name: categoriesTable.name })
    .from(categoriesTable)
    .where(isNull(categoriesTable.archivedAt))
    .orderBy(asc(categoriesTable.sortOrder), asc(categoriesTable.name));
  const chosen = cats.find((c) => c.id === category)?.id;
  const badges = await getChildBadges(db, chosen);

  return (
    <main className="flex grow flex-col gap-[18px]">
      <div className="flex flex-wrap items-center gap-3.5">
        <ChildTitle className="grow">My badges</ChildTitle>
        <nav aria-label="Filter badges" className="flex flex-wrap gap-2.5">
          {[{ id: undefined, name: "All" }, ...cats].map((c) => {
            const active = c.id === chosen;
            const pill = pillStyle(active);
            return (
              <Link
                key={c.id ?? "all"}
                href={c.id ? `/badges?category=${c.id}` : "/badges"}
                aria-current={active ? "page" : undefined}
                className={`${pill.className} min-h-[46px] text-[18px]`}
                style={pill.style}
                scroll={false}
              >
                {c.name}
              </Link>
            );
          })}
        </nav>
      </div>

      {badges.length === 0 ? (
        <EmptyNote>No badges here yet.</EmptyNote>
      ) : (
        <ul className="m-0 grid list-none content-start gap-x-[18px] gap-y-6 p-0 grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-4">
          {badges.map((badge, i) => {
            const tag = badge.locked ? "#C5CCF5" : plasticTriple(badge.colour).highlight;
            return (
              <li key={badge.id}>
                <Panel
                  className="rise flex h-full min-h-[266px] flex-col items-center gap-1.5 px-3.5 pt-[18px] pb-3.5 text-center"
                  style={{ animationDelay: `${Math.min(i, 12) * 40}ms` }}
                >
                  <div className="relative mb-4">
                    <Badge
                      level={badge.level}
                      colour={badge.colour}
                      iconSvg={badge.iconSvg}
                      size={104}
                      locked={badge.locked}
                      label={badge.locked ? `${badge.name}, not earned yet` : `${badge.name}, earned ${badge.times} times`}
                    />
                    {!badge.locked && (
                      <div
                        aria-hidden
                        className="sw absolute -right-3.5 -bottom-2 flex h-[34px] min-w-[38px] items-center justify-center rounded-full px-2 font-display text-[18px] font-extrabold text-ink [--b:#FFC914] [--c:#C98A00] [--d:3px]"
                      >
                        ×{badge.times}
                      </div>
                    )}
                  </div>
                  <div className="font-display text-[22px] leading-tight font-bold">{badge.name}</div>
                  <div className="text-[13px] font-extrabold tracking-[.04em] uppercase" style={{ color: tag }}>
                    {badge.categoryName} · Level {badge.level}
                    {badge.locked ? " · Locked" : ""}
                  </div>
                  {badge.description && <div className="text-[15px] leading-snug font-bold text-soft">{badge.description}</div>}
                </Panel>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
