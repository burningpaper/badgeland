import type { Metadata } from "next";
import { requestDb } from "@/auth/guards";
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
  const { levels, categories, latest } = await getChildProgress(await requestDb());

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

function CategoryCard({ category, delay }: { category: CategoryProgress; delay: number }) {
  const reward = category.nextReward;
  return (
    <Panel
      className="rise flex grow items-center gap-5 px-5 pt-3 pb-3.5 max-sm:flex-wrap max-sm:gap-3"
      style={{ animationDelay: `${delay}ms` }}
    >
      <Badge level={1} colour={category.colour} iconSvg={category.iconSvg} size={84} />
      <div className="flex min-w-0 grow flex-col gap-[7px]">
        <div className="flex items-baseline gap-3">
          <div className="font-display text-[27px] leading-tight font-extrabold">{category.name}</div>
          <div className="text-[15px] font-bold text-soft">
            {category.earned} {category.earned === 1 ? "badge" : "badges"}
          </div>
        </div>
        <ProgressTube
          value={reward?.progress ?? 1}
          colour={category.colour}
          label={reward ? `${category.name}: ${reward.toGoLabel} for ${reward.name}` : `${category.name}: all rewards earned`}
        />
        <div className="text-[16px] font-extrabold">{reward ? reward.toGoLabel : "All rewards earned!"}</div>
      </div>
      {reward && (
        <div className="flex w-[176px] shrink-0 flex-col items-center gap-2 text-center max-sm:w-full max-sm:flex-row max-sm:text-left">
          <Badge level={2} colour={reward.colour} iconSvg={reward.iconSvg ?? SEED_ICONS.gift} size={52} />
          <div className="mt-1 text-[15px] leading-tight font-extrabold">{reward.name}</div>
        </div>
      )}
    </Panel>
  );
}
