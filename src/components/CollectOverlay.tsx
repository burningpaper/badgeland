"use client";
/**
 * The collect moment. Whatever is waiting — a badge, the level-up it caused,
 * the reward that unlocked — plays one at a time, full screen, in order. The
 * child taps Collect (or Hooray!) to save it and move on; when the queue is
 * empty the overlay closes and the page refreshes to show the new numbers.
 *
 * Items already handled are remembered by id, so a background refresh that
 * delivers a fresh list mid-sequence can't replay or skip anything.
 */
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { collectAwardAction, celebrateUnlockAction } from "@/app/(child)/actions";
import { Badge } from "@/components/badge/Badge";
import { SEED_ICONS } from "@/components/badge/icons";
import { PlasticButton } from "@/components/ui/plastic";
import { Celebration } from "@/celebration/Celebration";
import { REWARD_RECIPE } from "@/celebration/prebuilt";
import { playSound } from "@/celebration/sound";
import { plasticTriple } from "@/domain/colour";
import type { PendingBadge, PendingCelebration, PendingReward } from "@/server/queries/child";

const keyOf = (item: PendingCelebration) => (item.kind === "badge" ? item.awardId : item.unlockId);

export function CollectOverlay({ items }: { items: PendingCelebration[] }) {
  const router = useRouter();
  const [handled, setHandled] = useState<Set<string>>(() => new Set());
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const current = items.find((item) => !handled.has(keyOf(item)));

  if (!current) return null;
  const isLast = items.filter((item) => !handled.has(keyOf(item))).length === 1;

  const save = () =>
    startTransition(async () => {
      playSound(current.kind === "badge" ? current.recipe.sound : REWARD_RECIPE.sound);
      const result =
        current.kind === "badge" ? await collectAwardAction(current.awardId) : await celebrateUnlockAction(current.unlockId);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setError(null);
      setHandled((done) => new Set(done).add(keyOf(current)));
      if (isLast) router.refresh();
    });

  return current.kind === "badge" ? (
    <BadgeMoment key={keyOf(current)} item={current} onCollect={save} pending={pending} error={error} />
  ) : (
    <RewardMoment key={keyOf(current)} item={current} onHooray={save} pending={pending} error={error} />
  );
}

type MomentProps = { pending: boolean; error: string | null };

function SaveError({ error, onLight = false }: { error: string | null; onLight?: boolean }) {
  return (
    <p role="alert" className={`m-0 min-h-6 text-center text-[16px] font-extrabold ${onLight ? "text-danger" : "text-[#FFB4A8]"}`}>
      {error ?? ""}
    </p>
  );
}

function BadgeMoment({ item, onCollect, pending, error }: MomentProps & { item: PendingBadge; onCollect: () => void }) {
  const shadow = plasticTriple(item.colour).shadow;
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="collect-title"
      className="night-sky theme-dark fixed inset-0 z-50 flex flex-col items-center justify-center gap-2 overflow-hidden px-6 pt-[calc(32px+var(--safe-top))] pb-[calc(32px+var(--safe-bottom))] text-center"
    >
      <div className="relative z-20 flex flex-col items-center gap-2">
        <div className="text-[15px] font-extrabold tracking-[.08em] text-sunshine uppercase">
          {item.categoryName} · Level {item.level} badge
        </div>
        <h1
          id="collect-title"
          className="m-0 font-display text-[60px] leading-none font-extrabold max-sm:text-[42px]"
          style={{ textShadow: `0 5px 1px ${shadow}` }}
        >
          You earned a badge!
        </h1>
      </div>
      <div className="my-10 max-sm:my-8">
        <Celebration recipe={item.recipe} colour={item.colour} level={item.level} size={230}>
          <Badge level={item.level} colour={item.colour} iconSvg={item.iconSvg} size={230} label={item.name} />
        </Celebration>
      </div>
      <div className="relative z-20 flex flex-col items-center gap-2">
        <div className="font-display text-[38px] leading-tight font-extrabold">{item.name}</div>
        {item.description && <p className="m-0 max-w-lg text-[18px] font-bold text-soft">{item.description}</p>}
        <PlasticButton onDark size="lg" onClick={onCollect} disabled={pending} className="mt-3 min-w-[236px] font-display text-[30px]">
          Collect
        </PlasticButton>
        <SaveError error={error} />
        {item.nextHint && <div className="text-[16px] font-bold text-soft">{item.nextHint}</div>}
      </div>
    </div>
  );
}

function RewardMoment({ item, onHooray, pending, error }: MomentProps & { item: PendingReward; onHooray: () => void }) {
  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="reward-title"
      className="fixed inset-0 z-50 flex flex-col items-center justify-center gap-2 overflow-hidden bg-[#FFC93C] px-6 pt-[calc(32px+var(--safe-top))] pb-[calc(32px+var(--safe-bottom))] text-center text-ink"
    >
      <div className="relative z-20 flex flex-col items-center gap-2">
        <div className="text-[16px] font-extrabold tracking-[.06em] uppercase">{item.reasonLabel}</div>
        <h1
          id="reward-title"
          className="m-0 font-display text-[64px] leading-none font-extrabold [text-shadow:0_4px_0_#FFE680] max-sm:text-[44px]"
        >
          Reward unlocked!
        </h1>
      </div>
      <div className="my-10 max-sm:my-8">
        <Celebration recipe={REWARD_RECIPE} colour={item.colour} level={2} size={220}>
          <Badge level={2} colour={item.colour} iconSvg={item.iconSvg ?? SEED_ICONS.gift} size={220} label={item.name} />
        </Celebration>
      </div>
      <div className="relative z-20 flex flex-col items-center gap-2">
        <div className="font-display text-[40px] leading-tight font-extrabold">{item.name}</div>
        <p className="m-0 max-w-xl text-[19px] font-bold">
          {item.description ? `${item.description} ` : ""}Ask a grown-up for your reward.
        </p>
        <PlasticButton tone="rocket" size="lg" onClick={onHooray} disabled={pending} className="mt-3 min-w-[236px] font-display text-[30px]">
          Hooray!
        </PlasticButton>
        <SaveError error={error} onLight />
      </div>
    </div>
  );
}
