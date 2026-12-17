"use client";
/**
 * The Categories list: rename or recolour a category in place, add a new one
 * (it arrives with its two level-up badges), or delete one after a warning
 * that its badges and rewards go with it.
 */
import { useState, useTransition } from "react";
import { PICKABLE, PLASTIC, plasticTriple } from "@/domain/colour";
import type { AdminCategory } from "@/server/queries/admin";
import { archiveCategoryAction, saveCategoryAction } from "@/app/parent/(authed)/admin/actions";
import { PlasticButton } from "@/components/ui/plastic";
import { ColourPicker } from "./ColourPicker";
import { ConfirmDialog, FormError, fieldClass } from "./ui";

/** The first plastic colour no category is using yet, so new categories look distinct. */
function nextColour(categories: AdminCategory[]): string {
  const used = new Set(categories.map((c) => c.colour.toUpperCase()));
  const free = PICKABLE.map((key) => PLASTIC[key].base).find((base) => !used.has(base.toUpperCase()));
  return free ?? PLASTIC.galaxy.base;
}

export function CategoryList({ categories }: { categories: AdminCategory[] }) {
  const [name, setName] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  const add = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await saveCategoryAction({ name, colour: nextColour(categories) });
      if (result.ok) setName("");
      else setError(result.message);
    });
  };

  return (
    <div className="flex flex-col gap-2.5">
      {categories.length === 0 && (
        <div className="rise rounded-[18px] border-2 border-dashed border-line px-4 py-3.5">
          <p className="m-0 text-[17px] font-extrabold">Add your first category</p>
          <p className="m-0 mt-1 text-[15px] font-semibold text-soft-ink">
            Categories group badges, like Bedtime or Mornings. Each one gets its own Level 2 and Level 3 badges.
          </p>
        </div>
      )}
      <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
        {categories.map((category) => (
          <CategoryRow key={`${category.id}:${category.name}:${category.colour}`} category={category} />
        ))}
      </ul>
      <form onSubmit={add} className="flex flex-col gap-2">
        <div className="flex gap-2.5">
          <input
            aria-label="New category name"
            placeholder="New category name"
            className={fieldClass}
            value={name}
            maxLength={30}
            onChange={(e) => setName(e.target.value)}
          />
          <PlasticButton type="submit" size="sm" disabled={pending} className="shrink-0">
            Add category
          </PlasticButton>
        </div>
        <FormError message={error} />
      </form>
    </div>
  );
}

function CategoryRow({ category }: { category: AdminCategory }) {
  const [name, setName] = useState(category.name);
  const [colour, setColour] = useState(category.colour);
  const [picking, setPicking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const dirty = name !== category.name || colour !== category.colour;
  const triple = plasticTriple(colour);

  const save = (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    startTransition(async () => {
      const result = await saveCategoryAction({ id: category.id, name, colour });
      if (result.ok) setPicking(false);
      else setError(result.message);
    });
  };

  const archive = () =>
    startTransition(async () => {
      const result = await archiveCategoryAction(category.id);
      setConfirming(false);
      if (!result.ok) setError(result.message);
    });

  return (
    <li className="flex flex-col gap-3 rounded-[18px] bg-well p-3">
      <form onSubmit={save} className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          aria-label={`${category.name} colour`}
          aria-expanded={picking}
          onClick={() => setPicking((p) => !p)}
          className="b shrink-0 transition hover:scale-105 active:scale-95"
          style={
            {
              "--s": "44px",
              "--d": "3px",
              "--r": "50%",
              "--a": triple.highlight,
              "--b": triple.base,
              "--c": triple.shadow,
            } as React.CSSProperties
          }
        />
        <input
          aria-label={`${category.name} name`}
          className={`${fieldClass} min-w-0 flex-1 basis-40`}
          value={name}
          maxLength={30}
          onChange={(e) => setName(e.target.value)}
        />
        <span className="text-[14px] font-semibold whitespace-nowrap text-soft-ink">
          {category.badgeCount} {category.badgeCount === 1 ? "badge" : "badges"}
        </span>
        {dirty ? (
          <PlasticButton type="submit" size="sm" disabled={pending} aria-label={`Save ${category.name}`}>
            Save
          </PlasticButton>
        ) : (
          <button
            type="button"
            aria-label={`Delete ${category.name}`}
            onClick={() => setConfirming(true)}
            className="rounded-lg px-2 py-2 text-[15px] font-extrabold text-danger hover:underline"
          >
            Delete
          </button>
        )}
      </form>
      {picking && (
        <div className="rise rounded-xl bg-white p-3">
          <ColourPicker value={colour} onChange={setColour} label={`${category.name} colour`} />
        </div>
      )}
      <FormError message={error} />
      {confirming && (
        <ConfirmDialog
          title={`Delete ${category.name}?`}
          body={
            <>
              Its {category.badgeCount} {category.badgeCount === 1 ? "badge" : "badges"}, its level-up badges and any rewards
              that count them will be deleted too. Everything already earned stays in your child&apos;s collection.
            </>
          }
          confirmLabel="Yes, delete it"
          pending={pending}
          onConfirm={archive}
          onCancel={() => setConfirming(false)}
        />
      )}
    </li>
  );
}
