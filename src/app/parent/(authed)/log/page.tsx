import type { Metadata } from "next";
import { requestDb } from "@/auth/guards";
import { ensureSettings } from "@/db/client";
import { Badge } from "@/components/badge/Badge";
import { SEED_ICONS } from "@/components/badge/icons";
import { DeliverButton, UndoButton } from "@/components/parent/LogButtons";
import { FlatProgress } from "@/components/ui/plastic";
import { dayLabel, whenLabel } from "@/domain/when";
import type { UndoReason } from "@/server/errors";
import { getRewardsAndLog, type LogRow, type UnlockView } from "@/server/queries/parent";

export const metadata: Metadata = { title: "Rewards and log · Badgeworld" };

export default async function RewardsAndLogPage() {
  const db = await requestDb();
  const { timezone } = await ensureSettings(db);
  const { due, delivered, comingUp, log } = await getRewardsAndLog(db);
  const now = new Date();

  return (
    <main className="grid min-h-0 grow gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section aria-labelledby="due-heading" className="flex flex-col gap-3">
        <h1 id="due-heading" className="m-0 font-display text-[32px] leading-tight font-extrabold">
          Rewards due
        </h1>
        {due.length === 0 && delivered.length === 0 && (
          <p className="m-0 rounded-2xl bg-white px-4 py-4 text-[16px] font-semibold text-soft-ink">
            No rewards unlocked yet. They&apos;ll appear here the moment one is earned.
          </p>
        )}
        {due.map((u) => (
          <UnlockCard key={u.id} unlock={u} meta={`Unlocked ${dayLabel(u.unlockedAt, now, timezone)} · ${u.targetLabel}`}>
            <DeliverButton unlockId={u.id} rewardName={u.name} />
          </UnlockCard>
        ))}
        {delivered.map((u) => (
          <UnlockCard
            key={u.id}
            unlock={u}
            meta={`Unlocked ${dayLabel(u.unlockedAt, now, timezone)} · delivered ${dayLabel(u.deliveredAt!, now, timezone)}`}
          >
            <span className="flex shrink-0 items-center gap-1.5 text-[15px] font-extrabold text-[#1F7A5C]">
              <svg aria-hidden width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
                <path d="M5 12.5l4.5 4.5L19 7.5" />
              </svg>
              Delivered
            </span>
          </UnlockCard>
        ))}

        <h2 className="mt-2.5 mb-0 text-[14px] font-extrabold tracking-[.06em] text-soft-ink uppercase">Coming up</h2>
        {comingUp.length === 0 && (
          <p className="m-0 text-[15px] font-semibold text-soft-ink">Nothing in progress. Add a reward in the Admin tool.</p>
        )}
        {comingUp.map((c) => (
          <div key={c.rewardId} className="flex flex-col gap-2 rounded-[14px] bg-white px-4 py-3">
            <div className="flex flex-col justify-between gap-x-3 text-[16px] sm:flex-row">
              <span className="font-extrabold">{c.name}</span>
              <span className="font-semibold text-soft-ink">{c.label}</span>
            </div>
            <FlatProgress value={c.count / c.required} label={`${c.name}: ${c.label}`} />
          </div>
        ))}
      </section>

      <section aria-labelledby="log-heading" className="flex flex-col gap-1 rounded-[20px] bg-white px-[22px] py-5">
        <div className="mb-1.5 flex flex-wrap items-baseline gap-x-3 gap-y-1">
          <h2 id="log-heading" className="m-0 grow font-display text-[26px] leading-tight font-extrabold">
            Award log
          </h2>
          <p className="m-0 text-[14px] font-semibold text-soft-ink">Undo is for mis-taps. Badges are never taken away.</p>
        </div>
        {log.length === 0 && (
          <p className="m-0 border-t border-select-tint py-4 text-[15px] font-semibold text-soft-ink">No badges awarded yet.</p>
        )}
        <ul className="m-0 list-none p-0">
          {log.map((row) => (
            <LogItem key={row.eventId} row={row} when={whenLabel(row.at, now, timezone)} />
          ))}
        </ul>
      </section>
    </main>
  );
}

function UnlockCard({ unlock, meta, children }: { unlock: UnlockView; meta: string; children: React.ReactNode }) {
  const open = unlock.deliveredAt === null;
  return (
    <div
      className={`rise flex items-center gap-3.5 rounded-2xl border-[3px] bg-white px-4 py-3.5 ${
        open ? "border-[#FFC93C]" : "border-transparent"
      }`}
    >
      <div className="pb-1">
        <Badge level={2} colour={unlock.colour} iconSvg={unlock.iconSvg ?? SEED_ICONS.gift} size={52} />
      </div>
      <div className="min-w-0 grow">
        <div className="text-[18px] leading-tight font-extrabold">{unlock.name}</div>
        <div className="text-[14px] font-semibold text-soft-ink">{meta}</div>
      </div>
      {children}
    </div>
  );
}

/** What a log row says instead of Undo, by the reason Undo isn't allowed. */
const UNDO_LABEL: Record<UndoReason, string> = {
  collected: "Collected",
  delivered: "Delivered",
  "consumed-by-later-event": "Levelled up",
  "already-undone": "Undone",
};

function LogItem({ row, when }: { row: LogRow; when: string }) {
  const details = [
    `${row.categoryName} · Level ${row.level}`,
    row.direct ? null : "levelled up on its own",
    row.levelUps.length > 0 ? `levelled up to ${row.levelUps.join(" and ")}` : null,
    row.note,
  ].filter(Boolean);
  return (
    <li className="flex items-center gap-3 border-t border-select-tint py-2.5">
      <div className="pb-[3px]">
        <Badge level={row.level} colour={row.colour} iconSvg={row.iconSvg} size={42} />
      </div>
      <div className="min-w-0 grow">
        <div className="text-[16px]">
          <span className="font-extrabold">{row.badgeName}</span>{" "}
          <span className="font-semibold text-soft-ink">· {when}</span>
        </div>
        <div className="text-[14px] font-semibold text-soft-ink">{details.join(" · ")}</div>
      </div>
      {row.undo.ok ? (
        <UndoButton eventId={row.eventId} badgeName={row.badgeName} />
      ) : (
        <span className="shrink-0 text-[14px] font-extrabold text-soft-ink">
          {UNDO_LABEL[row.undo.reason]}
        </span>
      )}
    </li>
  );
}
