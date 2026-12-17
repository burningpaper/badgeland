"use client";
/**
 * The admin's two-pane shape: a list on the left, the editor on the right.
 * On a phone only one pane shows at a time, with a back link to the list.
 */
import type { ReactNode } from "react";
import { Badge } from "@/components/badge/Badge";
import type { Level } from "@/domain/types";
import { PlasticButton } from "@/components/ui/plastic";
import { EditorPanel, PanelTitle } from "./ui";

export type ListItem = { id: string; name: string; summary: string; colour: string; iconSvg: string | null; level: Level };

type Props = {
  title: string;
  newLabel: string;
  groups: { label?: string; items: ListItem[] }[];
  selectedId: string | null;
  editing: boolean;
  onSelect: (id: string) => void;
  onNew: () => void;
  onBack: () => void;
  emptyText: string;
  editor: ReactNode;
  className?: string;
};

export function ListEditor({ title, newLabel, groups, selectedId, editing, onSelect, onNew, onBack, emptyText, editor, className }: Props) {
  const total = groups.reduce((n, g) => n + g.items.length, 0);
  return (
    <main className={`grid min-h-0 grow items-start gap-5 ${className ?? "lg:grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)]"}`}>
      <h1 className="sr-only">Admin · {title}</h1>
      <EditorPanel className={editing ? "max-lg:hidden" : ""} aria-labelledby="admin-list-title">
        <div className="flex items-center justify-between gap-3">
          <PanelTitle id="admin-list-title">{title}</PanelTitle>
          <PlasticButton size="sm" onClick={onNew}>
            {newLabel}
          </PlasticButton>
        </div>
        {total === 0 && <p className="m-0 text-[16px] font-semibold text-soft-ink">{emptyText}</p>}
        {groups.map((group, g) =>
          group.items.length === 0 ? null : (
            <div key={g} className="flex flex-col gap-1">
              {group.label && (
                <h3 className="m-0 mt-2 mb-1 px-2 text-[13px] font-extrabold tracking-[.06em] text-soft-ink uppercase">
                  {group.label}
                </h3>
              )}
              <ul className="m-0 flex list-none flex-col gap-1 p-0">
                {group.items.map((item) => {
                  const active = item.id === selectedId;
                  return (
                    <li key={item.id}>
                      <button
                        type="button"
                        aria-current={active ? "true" : undefined}
                        onClick={() => onSelect(item.id)}
                        className={`flex w-full items-center gap-3.5 rounded-2xl px-2.5 py-2 text-left transition duration-150 ${
                          active ? "bg-select-tint" : "hover:bg-well"
                        }`}
                      >
                        <Badge level={item.level} colour={item.colour} iconSvg={item.iconSvg} size={46} className="shrink-0" />
                        <span className="flex min-w-0 flex-col">
                          <span className="truncate text-[17px] font-extrabold">{item.name}</span>
                          <span className="truncate text-[13px] font-semibold text-soft-ink">{item.summary}</span>
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ul>
            </div>
          ),
        )}
      </EditorPanel>

      <div className={`flex min-w-0 flex-col gap-3 ${editing ? "" : "max-lg:hidden"}`}>
        <button
          type="button"
          onClick={onBack}
          className="self-start rounded-lg px-1 py-1 text-[16px] font-extrabold text-select hover:underline lg:hidden"
        >
          ← All {title.toLowerCase()}
        </button>
        {editor}
      </div>
    </main>
  );
}

export function NothingSelected({ text }: { text: string }) {
  return (
    <EditorPanel className="min-h-[300px] items-center justify-center text-center max-lg:hidden">
      <p className="m-0 max-w-xs text-[17px] font-bold text-soft-ink">{text}</p>
    </EditorPanel>
  );
}
