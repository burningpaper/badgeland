"use client";
/** Admin · Badges: every live badge on the left, the selected one's editor on the right. */
import { useCallback, useState } from "react";
import type { getAdminBadges } from "@/server/queries/admin";
import { BadgeEditor } from "./BadgeEditor";
import { ListEditor, NothingSelected, type ListItem } from "./ListEditor";
import { AdminToast, type ToastMessage } from "./ui";

type Data = Awaited<ReturnType<typeof getAdminBadges>>;
type Selection = { mode: "none" } | { mode: "new" } | { mode: "edit"; id: string };

export function BadgeAdmin({ data }: { data: Data }) {
  const [selection, setSelection] = useState<Selection>(() =>
    data.badges[0] ? { mode: "edit", id: data.badges[0].id } : { mode: "none" },
  );
  const [editing, setEditing] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);
  const dismiss = useCallback(() => setToast(null), []);

  const toItem = (b: Data["badges"][number]): ListItem => b;
  const selected = selection.mode === "edit" ? data.badges.find((b) => b.id === selection.id) ?? null : null;
  const close = () => {
    setSelection({ mode: "none" });
    setEditing(false);
  };

  const editor =
    data.categories.length === 0 ? (
      <NothingSelected text="Add a category first (Categories and levels), then make badges for it." />
    ) : selection.mode === "new" || selected ? (
      <BadgeEditor
        key={selected?.id ?? "new"}
        badge={selected}
        categories={data.categories}
        animations={data.animations}
        onSaved={(id) => {
          setSelection({ mode: "edit", id });
          setToast({ tone: "done", text: "Badge saved." });
        }}
        onDone={close}
      />
    ) : (
      <NothingSelected text="Pick a badge on the left to change it, or make a new one." />
    );

  return (
    <>
      <ListEditor
        title="Badges"
        newLabel="New badge"
        groups={[
          { items: data.badges.filter((b) => !b.isRollup).map(toItem) },
          { label: "Level-up badges", items: data.badges.filter((b) => b.isRollup).map(toItem) },
        ]}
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
        emptyText="No badges yet. Make the first one!"
        editor={editor}
      />
      {toast && <AdminToast toast={toast} onDismiss={dismiss} />}
    </>
  );
}
