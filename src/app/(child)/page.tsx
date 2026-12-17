import type { Metadata } from "next";
import Link from "next/link";
import { deviceDb } from "@/auth/guards";
import { Badge } from "@/components/badge/Badge";
import { SEED_ICONS } from "@/components/badge/icons";
import { ChildTitle, EmptyNote } from "@/components/child/bits";
import { Panel, PlasticLink, ProgressTube } from "@/components/ui/plastic";
import { PLASTIC } from "@/domain/colour";
import { getChildProgress, type CategoryProgress, type LevelTotal } from "@/server/queries/child";

export const metadata: Metadata = { title: "Your progress · Badgeworld" };

/** The look of each level's totals badge: red star, orange star, then a shield (grey until earned). */
const LEVEL_LOOK = {
  1: { colour: PLASTIC.fire.base, icon: SEED_ICONS.star },
  2: { colour: PLASTIC.digger.base, icon: SEED_ICONS.star },
  3: { colour: PLASTIC.sunshine.base, icon: SEED_ICONS.star },
} as const;

export default async function ProgressPage() {
  const { levels, categories, latest } = await getChildProgress(await deviceDb());

  return (
    <main className="flex grow flex-col gap-[18px]">
      <ChildTitle>Your progress</ChildTitle>
      <div className="grid gap-[18px] md:grid-cols-3">
        {levels.map((level, i) => (
          <LevelCard key={level.level} total={level} delay={i * 60} />
        ))}
      </div>

      {categories.length === 0 ? (
        <EmptyNote>No badges to collect yet. Ask a grown-up to set some up!</EmptyNote>
      ) : (
        <div className="grid grow gap-[22px] pb-2 lg:grid-cols-[minmax(0,1.9fr)_minmax(0,1fr)]">
          <div className="flex flex-col gap-[22px]">
            {categories.map((category, i) => (
              <CategoryCard key={category.id} category={category} delay={150 + i * 70} />
            ))}
          </div>
          <Panel className="rise flex flex-col gap-3 px-5 pt-[18px] pb-5 [animation-delay:250ms]">
            <h2 className="m-0 font-display text-[24px] font-extrabold">Latest badges</h2>
            {latest.length === 0 && (
              <p className="m-0 text-[17px] font-bold text-soft">Your first badge is waiting to be earned!</p>
            )}
            <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
              {latest.map((badge, i) => (
                <li key={`${badge.badgeId}-${i}`} className="flex items-center gap-3.5">
                  <div className="pb-1">
                    <Badge level={badge.level} colour={badge.colour} iconSvg={badge.iconSvg} size={56} />
                  </div>
                  <div>
                    <div className="font-display text-[19px] leading-tight font-bold">{badge.name}</div>
                    <div className="text-[14px] font-bold text-soft">{badge.when}</div>
                  </div>
                </li>
              ))}
            </ul>
            <PlasticLink href="/badges" tone="rocket" size="md" shape="pill" onDark className="mt-auto w-full font-display text-[19px]">
              See all my badges
            </PlasticLink>
          </Panel>
        </div>
      )}
    </main>
  );
}

function LevelCard({ total, delay }: { total: LevelTotal; delay: number }) {
  const look = LEVEL_LOOK[total.level];
  return (
    <Panel
      className="rise flex items-center gap-4 px-[18px] pt-3 pb-3.5 md:max-lg:flex-wrap md:max-lg:justify-center md:max-lg:gap-y-1 md:max-lg:text-center"
      style={{ animationDelay: `${delay}ms` }}
    >
      <Badge
        level={total.level}
        colour={look.colour}
        iconSvg={look.icon}
        size={62}
        locked={total.level === 3 && total.count === 0}
      />
      <div className="min-w-9 text-center font-display text-[50px] leading-none font-extrabold">{total.count}</div>
      <div className="flex flex-col gap-0.5 md:max-lg:basis-full">
        <div className="font-display text-[21px] leading-tight font-bold">Level {total.level} badges</div>
        <div className="text-[15px] font-bold text-soft">{total.next}</div>
      </div>
    </Panel>
  );
}

/**
 * One category: how many badges it has given, then a bar for each reward that
 * counts its badges. Each bar says exactly what it counts ("2 of 5 Brush teeth
 * badges"), so a reward for one badge never passes for the whole category.
 */
function CategoryCard({ category, delay }: { category: CategoryProgress; delay: number }) {
  return (
    <Panel className="rise flex flex-col gap-4 px-5 pt-4 pb-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center gap-4">
        <Badge level={1} colour={category.colour} iconSvg={category.iconSvg} size={64} />
        <div className="flex min-w-0 flex-wrap items-baseline gap-x-3">
          <h2 className="m-0 font-display text-[27px] leading-tight font-extrabold">{category.name}</h2>
          <span className="text-[15px] font-bold text-soft">
            {category.earned} {category.earned === 1 ? "badge" : "badges"}
          </span>
        </div>
      </div>

      {category.rewards.length === 0 ? (
        <p className="m-0 text-[16px] font-bold text-soft">No rewards to work toward here yet.</p>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3.5 p-0">
          {category.rewards.map((reward) => (
            <li key={reward.rewardId} className="flex items-center gap-3.5">
              <div className="shrink-0 pb-1">
                <Badge level={2} colour={reward.colour} iconSvg={reward.iconSvg ?? SEED_ICONS.gift} size={46} />
              </div>
              <div className="flex min-w-0 grow flex-col gap-1.5">
                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                  <span className="text-[18px] leading-tight font-extrabold">{reward.name}</span>
                  <span className="text-[15px] font-bold text-soft">{reward.countLabel}</span>
                </div>
                <ProgressTube value={reward.progress} colour={category.colour} label={`${reward.name}: ${reward.countLabel}`} />
              </div>
            </li>
          ))}
        </ul>
      )}

      {category.moreRewards > 0 && (
        <Link href="/rewards" className="self-start text-[15px] font-extrabold text-soft underline-offset-4 hover:underline">
          +{category.moreRewards} more {category.moreRewards === 1 ? "reward" : "rewards"} on the Rewards page
        </Link>
      )}
    </Panel>
  );
}
