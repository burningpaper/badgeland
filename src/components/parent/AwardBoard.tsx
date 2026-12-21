"use client";
/**
 * "Award a badge": category filters, a grid of badge cards, and a detail
 * panel for the selected badge with the note, the forecast and the big
 * Award button. On a phone the panel becomes a bottom sheet. After an award
 * a toast offers Undo for a few seconds — mis-taps happen.
 */
import { useCallback, useEffect, useState, useTransition } from "react";
import type { AwardableBadge, AwardScreen } from "@/server/queries/parent";
import { awardAction, undoAction } from "@/app/parent/actions";
import { Badge } from "@/components/badge/Badge";
import { PlasticButton } from "@/components/ui/plastic";

type Toast = { tone: "done" | "error"; text: string; eventId?: string };

export function AwardBoard({ data }: { data: AwardScreen }) {
  const [filter, setFilter] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(data.badges[0]?.id ?? null);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [toast, setToast] = useState<Toast | null>(null);

  const shown = filter ? data.badges.filter((b) => b.categoryId === filter) : data.badges;
  const selected = data.badges.find((b) => b.id === selectedId) ?? null;

  const closeSheet = useCallback(() => setSheetOpen(false), []);
  const dismissToast = useCallback(() => setToast(null), []);

  const choose = (badge: AwardableBadge) => {
    setSelectedId(badge.id);
    setSheetOpen(true);
  };

  if (data.badges.length === 0) {
    return (
      <main className="flex flex-col items-start gap-3">
        <h1 className="m-0 font-display text-[32px] font-extrabold">Award a badge</h1>
        <p className="m-0 text-[17px] text-soft-ink">
          There are no badges yet. Add some in the Admin tool and they&apos;ll appear here.
        </p>
      </main>
    );
  }

  return (
    <main className="flex min-h-0 grow flex-col gap-[18px]">
      <div className="flex flex-wrap items-center gap-3.5">
        <h1 className="m-0 grow font-display text-[32px] font-extrabold leading-tight">Award a badge</h1>
        <div role="group" aria-label="Filter by category" className="flex flex-wrap gap-2">
          <FilterPill label="All" active={filter === null} onClick={() => setFilter(null)} />
          {data.categories.map((c) => (
            <FilterPill key={c.id} label={c.name} active={filter === c.id} onClick={() => setFilter(c.id)} />
          ))}
        </div>
      </div>

      <div className="grid min-h-0 grow gap-5 md:grid-cols-[minmax(0,1.75fr)_minmax(0,1fr)]">
        <div className="grid content-start gap-3 sm:grid-cols-2">
          {shown.map((badge, i) => (
            <BadgeCard
              key={badge.id}
              badge={badge}
              selected={badge.id === selectedId}
              onClick={() => choose(badge)}
              delay={i * 30}
            />
          ))}
        </div>

        {selected && (
          <>
            {sheetOpen && (
              <button
                type="button"
                aria-label="Close"
                onClick={closeSheet}
                className="fixed inset-0 z-20 bg-ink/40 md:hidden"
              />
            )}
            <DetailPanel
              key={selected.id}
              badge={selected}
              childName={data.childName}
              open={sheetOpen}
              onClose={closeSheet}
              onResult={(result) => {
                setToast(result);
                if (result.tone === "done") setSheetOpen(false);
              }}
            />
          </>
        )}
      </div>

      {toast && <AwardToast toast={toast} onDismiss={dismissToast} onUndone={setToast} />}
    </main>
  );
}

function FilterPill({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={`min-h-11 rounded-full border-2 px-4 py-2 text-[15px] font-extrabold transition-colors duration-150 ${
        active ? "border-ink bg-ink text-white" : "border-line bg-white text-ink hover:border-select"
      }`}
    >
      {label}
    </button>
  );
}

function BadgeCard({
  badge,
  selected,
  onClick,
  delay,
}: {
  badge: AwardableBadge;
  selected: boolean;
  onClick: () => void;
  delay: number;
}) {
  const capped = badge.status.disabled;
  return (
    <button
      type="button"
      aria-pressed={selected}
      onClick={onClick}
      style={{ animationDelay: `${delay}ms` }}
      className={`rise flex min-h-[92px] items-center gap-3 rounded-2xl border-[3px] px-3.5 py-3 text-left transition duration-150 hover:-translate-y-0.5 ${
        selected ? "border-select" : "border-transparent hover:border-line"
      } ${capped ? "bg-[#E9EBF5] text-soft-ink" : "bg-white text-ink"}`}
    >
      <span className={`flex pb-1 transition-opacity ${capped ? "opacity-55" : ""}`}>
        <Badge level={badge.level} colour={badge.colour} iconSvg={badge.iconSvg} size={56} />
      </span>
      <span className="flex min-w-0 flex-col gap-[3px]">
        <span className="text-[17px] leading-tight font-extrabold">{badge.name}</span>
        <span className="text-[14px] font-semibold text-soft-ink">
          {badge.categoryName} · Level {badge.level}
        </span>
        <span className={`text-[14px] font-extrabold ${capped ? "text-soft-ink" : "text-[#1F7A5C]"}`}>
          {badge.status.label}
        </span>
      </span>
    </button>
  );
}

function DetailPanel({
  badge,
  childName,
  open,
  onClose,
  onResult,
}: {
  badge: AwardableBadge;
  childName: string;
  open: boolean;
  onClose: () => void;
  onResult: (toast: Toast) => void;
}) {
  const [note, setNote] = useState("");
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => event.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  const award = () =>
    startTransition(async () => {
      const result = await awardAction(badge.id, note);
      if (result.ok) {
        setNote("");
        onResult({ tone: "done", text: `${badge.name} awarded.`, eventId: result.eventId });
      } else {
        onResult({ tone: "error", text: result.message });
      }
    });

  return (
    <aside
      aria-label={`${badge.name} details`}
      className={`fixed inset-x-0 bottom-0 z-30 flex max-h-[88dvh] flex-col gap-3 overflow-y-auto rounded-t-[24px] bg-white p-[22px] pb-[calc(22px+var(--safe-bottom))] md:pb-[22px] shadow-[0_-12px_40px_rgba(27,31,75,0.25)] md:static md:z-auto md:max-h-none md:rounded-[20px] md:shadow-none ${
        open ? "sheet-up" : "max-md:hidden"
      }`}
    >
      <div className="mx-auto -mt-2 mb-1 h-1.5 w-12 rounded-full bg-line md:hidden" aria-hidden />
      <div className="rise flex items-center gap-3.5">
        <div className="pb-1.5">
          <Badge level={badge.level} colour={badge.colour} iconSvg={badge.iconSvg} size={84} />
        </div>
        <div>
          <h2 className="m-0 font-display text-[26px] leading-tight font-extrabold">{badge.name}</h2>
          <div className="mt-0.5 text-[14px] font-semibold text-soft-ink">
            {badge.categoryName} · Level {badge.level}
          </div>
        </div>
      </div>
      {badge.description && (
        <div className="rounded-[14px] bg-well px-3.5 py-3">
          <div className="text-[13px] font-extrabold tracking-[.05em] text-soft-ink uppercase">How you earn this</div>
          <div className="mt-1 text-[16px] leading-snug font-semibold">{badge.description}</div>
        </div>
      )}
      <label htmlFor="award-note" className="text-[14px] font-extrabold text-soft-ink">
        Note for the log (optional)
      </label>
      <textarea
        id="award-note"
        rows={2}
        maxLength={200}
        value={note}
        onChange={(event) => setNote(event.target.value)}
        placeholder="Went up without being asked twice"
        className="-mt-1.5 resize-none rounded-xl border-2 border-line px-3 py-2.5 text-[15px] font-semibold text-ink outline-none transition focus:border-select"
      />
      <p className="m-0 text-[14px] leading-snug font-semibold text-soft-ink">{badge.forecast}</p>
      <div className="mt-auto flex flex-col gap-2 pt-2">
        <PlasticButton
          size="lg"
          shape="box"
          className="w-full"
          disabled={pending || badge.status.disabled}
          onClick={award}
        >
          {badge.status.disabled ? "Earned today" : pending ? "Awarding…" : "Award badge"}
        </PlasticButton>
        <p className="m-0 text-center text-[14px] font-semibold text-soft-ink">
          Then hand over the iPad so {childName} can collect it.
        </p>
      </div>
    </aside>
  );
}

function AwardToast({
  toast,
  onDismiss,
  onUndone,
}: {
  toast: Toast;
  onDismiss: () => void;
  onUndone: (toast: Toast) => void;
}) {
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    const timer = window.setTimeout(onDismiss, toast.eventId ? 8000 : 5000);
    return () => window.clearTimeout(timer);
  }, [toast, onDismiss]);

  const undo = () =>
    startTransition(async () => {
      const result = await undoAction(toast.eventId!);
      onUndone(result.ok ? { tone: "done", text: "Undone. Nothing was awarded." } : { tone: "error", text: result.message });
    });

  return (
    <div
      role="status"
      className={`toast-in fixed bottom-6 left-1/2 z-40 flex w-[min(92vw,480px)] -translate-x-1/2 items-center gap-4 rounded-2xl px-5 py-3.5 text-[16px] font-extrabold shadow-[0_12px_30px_rgba(27,31,75,0.3)] ${
        toast.tone === "error" ? "bg-danger text-white" : "bg-ink text-white"
      }`}
    >
      <span className="grow">{toast.text}</span>
      {toast.eventId && (
        <button
          type="button"
          onClick={undo}
          disabled={pending}
          className="rounded-lg px-3 py-2 text-sunshine underline-offset-4 hover:underline disabled:opacity-50"
        >
          Undo
        </button>
      )}
      <button type="button" aria-label="Dismiss" onClick={onDismiss} className="rounded-lg px-2 py-1 text-white/70 hover:text-white">
        ✕
      </button>
    </div>
  );
}
