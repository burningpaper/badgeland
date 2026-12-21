import type { Metadata } from "next";
import { deviceDb } from "@/auth/guards";
import { Badge } from "@/components/badge/Badge";
import { SEED_ICONS } from "@/components/badge/icons";
import { ChildTitle, EmptyNote, SectionLabel } from "@/components/child/bits";
import { Panel, ProgressTube } from "@/components/ui/plastic";
import { plasticTriple } from "@/domain/colour";
import { getChildRewards, type EarnedReward } from "@/server/queries/child";

export const metadata: Metadata = { title: "Rewards · Badgeworld" };

/** "You got this on Saturday" / "today" / "last night". */
function gotItWhen(when: string): string {
  if (/^(Today|Yesterday|Last night)$/.test(when)) return `You got this ${when.toLowerCase()}`;
  return `You got this on ${when}`;
}

export default async function RewardsPage() {
  const { toward, earned } = await getChildRewards(await deviceDb());

  return (
    <main className="flex grow flex-col gap-[18px]">
      <ChildTitle>Rewards</ChildTitle>

      <SectionLabel>Working toward</SectionLabel>
      {toward.length === 0 ? (
        <EmptyNote>No rewards to work toward right now.</EmptyNote>
      ) : (
        <div className="grid gap-[18px] md:grid-cols-2 lg:grid-cols-3">
          {toward.map((reward, i) => (
            <Panel key={reward.rewardId} className="rise flex flex-col gap-3 p-5" style={{ animationDelay: `${i * 60}ms` }}>
              <div className="flex items-center gap-4 pb-1.5">
                <Badge level={2} colour={reward.colour} iconSvg={reward.iconSvg ?? SEED_ICONS.gift} size={72} />
                <div className="font-display text-[25px] leading-tight font-extrabold">{reward.name}</div>
              </div>
              {reward.description && <div className="text-[15px] leading-snug font-bold text-soft">{reward.description}</div>}
              <ProgressTube
                value={reward.current / reward.required}
                colour={reward.barColour}
                label={`${reward.name}: ${reward.current} of ${reward.required} badges`}
              />
              <div className="flex justify-between text-[16px] font-extrabold">
                <span>
                  {reward.current} of {reward.required} badges
                </span>
                <span style={{ color: plasticTriple(reward.barColour).highlight }}>{reward.toGo} to go</span>
              </div>
            </Panel>
          ))}
        </div>
      )}

      {earned.length > 0 && (
        <>
          <SectionLabel className="mt-3.5">Earned</SectionLabel>
          <div className="grid gap-[18px] md:grid-cols-2 lg:grid-cols-3">
            {earned.map((reward, i) => (
              <EarnedCard key={reward.unlockId} reward={reward} delay={i * 60} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}

function EarnedCard({ reward, delay }: { reward: EarnedReward; delay: number }) {
  if (reward.status === "due") {
    return (
      <div
        className="sw rise flex items-center gap-4 rounded-[28px] p-5 text-ink [--b:#FFC914] [--c:#C98A00] [--d:8px]"
        style={{ animationDelay: `${delay}ms` }}
      >
        <div className="pb-[5px]">
          <Badge level={2} colour={reward.colour} iconSvg={reward.iconSvg ?? SEED_ICONS.gift} size={72} />
        </div>
        <div>
          <div className="font-display text-[26px] leading-tight font-extrabold">{reward.name}</div>
          <div className="mt-1 text-[16px] font-extrabold">Ready! Ask a grown-up</div>
        </div>
      </div>
    );
  }
  // Already handed over: greyed out, so the bright cards above are the ones still to come.
  return (
    <Panel className="rise p-5" style={{ animationDelay: `${delay}ms` }}>
      <div className="flex items-center gap-4 opacity-60 grayscale">
        <div className="pb-[5px]">
          <Badge level={2} colour={reward.colour} iconSvg={reward.iconSvg ?? SEED_ICONS.gift} size={72} />
        </div>
        <div className="text-soft">
          <div className="font-display text-[26px] leading-tight font-extrabold">{reward.name}</div>
          <div className="mt-1 flex items-center gap-1.5 text-[16px] font-extrabold">
            <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12.5l4.5 4.5L19 7.5" />
            </svg>
            {gotItWhen(reward.when)}
          </div>
        </div>
      </div>
    </Panel>
  );
}
