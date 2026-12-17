"use client";
/** Admin · Rewards: every live reward on the left, the selected one's editor on the right. */
import { useCallback, useState } from "react";
import type { getAdminRewards } from "@/server/queries/admin";
import { ListEditor, NothingSelected } from "./ListEditor";
import { RewardEditor } from "./RewardEditor";
import { AdminToast, type ToastMessage } from "./ui";

type Data = Awaited<ReturnType<typeof getAdminRewards>> & { childName: string };
type Selection = { mode: "none" } | { mode: "new" } | { mode: "edit"; id: string };

export function RewardAdmin({ data }: { data: Data }) {
  const [selection, setSelection] = useState<Selection>(() =>
    data.rewards[0] ? { mode: "edit", id: data.rewards[0].id } : { mode: "none" },
  );
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const dismiss = useCallback(() => setToast(null), []);

  const selected = selection.mode === "edit" ? data.rewards.find((r) => r.id === selection.id) ?? null : null;
  const close = () => {
    setSelection({ mode: "none" });
    setEditing(false);
  };

  const editor =
    data.categories.length === 0 ? (
      <NothingSelected text="Add a category and some badges first, then set rewards for them." />
    ) : selection.mode === "new" || selected ? (
      <RewardEditor
        key={selected?.id ?? "new"}
        reward={selected}
        childName={data.childName}
        categories={data.categories}
        badges={data.badges}
        onSaved={(id) => {
          setSelection({ mode: "edit", id });
          setToast({ tone: "done", text: "Reward saved." });
        }}
        onDone={close}
      />
    ) : (
      <NothingSelected text="Pick a reward on the left to change it, or make a new one." />
    );

  return (
    <>
      <ListEditor
        title="Rewards"
        newLabel="New reward"
        className="lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
        groups={[{ items: data.rewards.map((r) => ({ ...r, level: 2 as const })) }]}
        selectedId={selected?.id ?? null}
        editing={editing}
        onSelect={(id) => {
          setSelection({ mode: "edit", id });
          setEditing(true);
        }}
        onNew={() => {
          setSelection({ mode: "new" });
          setEditing(true);
        }}
        onBack={() => setEditing(false)}
        emptyText="No rewards yet. Add something worth working toward!"
        editor={editor}
      />
      {toast && <AdminToast toast={toast} onDismiss={dismiss} />}
    </>
  );
}
