// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PREBUILT } from "@/celebration/prebuilt";
import { SEED_ICONS } from "@/components/badge/icons";
import type { AdminBadge, AnimationOption } from "@/server/queries/admin";

vi.mock("@/app/parent/(authed)/admin/actions", () => ({
  saveBadgeAction: vi.fn(async () => ({ ok: true, id: "33333333-3333-4333-8333-333333333333" })),
  archiveBadgeAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/celebration/Celebration", () => ({
  Celebration: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
const { BadgeEditor } = await import("@/components/admin/BadgeEditor");
const actions = await import("@/app/parent/(authed)/admin/actions");

afterEach(() => {
  cleanup();
  vi.mocked(actions.saveBadgeAction).mockClear();
  vi.mocked(actions.archiveBadgeAction).mockClear();
});

const BEDTIME = { id: "11111111-1111-4111-8111-111111111111", name: "Bedtime", colour: "#7B3FF2" };
const MORNINGS = { id: "22222222-2222-4222-8222-222222222222", name: "Mornings", colour: "#1A7BFF" };
const animations: AnimationOption[] = PREBUILT.map((p, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i}`,
  name: p.name,
  levelHint: p.levelHint,
  source: "prebuilt",
  recipe: p.recipe,
}));
const firstLevel1 = animations.find((a) => a.levelHint === 1)!;

const existing = (over: Partial<AdminBadge> = {}): AdminBadge => ({
  id: "44444444-4444-4444-8444-444444444444",
  name: "In bed on time",
  description: "Be in bed before the timer runs out.",
  categoryId: BEDTIME.id,
  categoryName: "Bedtime",
  level: 1,
  colour: BEDTIME.colour,
  iconSvg: SEED_ICONS.planet,
  iconPrompt: null,
  animationId: firstLevel1.id,
  kind: "daily",
  dailyLimit: 1,
  isRollup: false,
  earned: false,
  summary: "Bedtime · Level 1 · Daily",
  ...over,
});

const renderEditor = (badge: AdminBadge | null, onSaved = vi.fn(), onDone = vi.fn()) =>
  render(
    <BadgeEditor
      badge={badge}
      categories={[BEDTIME, MORNINGS]}
      animations={animations}
      onSaved={onSaved}
      onDone={onDone}
    />,
  );

describe("<BadgeEditor>", () => {
  it("saves a new daily badge with the category's colour and sensible defaults", async () => {
    const onSaved = vi.fn();
    renderEditor(null, onSaved);
    fireEvent.change(screen.getByLabelText("Name"), { target: { value: "Teeth first time" } });
    fireEvent.change(screen.getByLabelText("Category"), { target: { value: MORNINGS.id } });
    fireEvent.change(screen.getByLabelText("Times a day"), { target: { value: "2" } });
    fireEvent.click(screen.getByRole("button", { name: "Save badge" }));

    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("33333333-3333-4333-8333-333333333333"));
    expect(actions.saveBadgeAction).toHaveBeenCalledWith({
      name: "Teeth first time",
      description: "",
      categoryId: MORNINGS.id,
      level: 1,
      colour: MORNINGS.colour,
      iconSvg: SEED_ICONS.star,
      iconPrompt: null,
      animationId: firstLevel1.id,
      kind: "daily",
      dailyLimit: 2,
    }, null);
  });

  it("sends a newly generated celebration to be stored with the badge", async () => {
    const recipe = PREBUILT[4].recipe;
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ recipe }), { status: 200 })));
    renderEditor(existing());
    fireEvent.change(screen.getByLabelText("Describe the celebration"), { target: { value: "sleepy stars" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Generate" })[1]);
    await waitFor(() => expect((screen.getByLabelText("Animation") as HTMLSelectElement).value).toBe("new"));
    fireEvent.click(screen.getByRole("button", { name: "Save badge" }));
    await waitFor(() => expect(actions.saveBadgeAction).toHaveBeenCalled());
    const [input, newAnimation] = vi.mocked(actions.saveBadgeAction).mock.calls[0] as unknown[];
    expect(input).toMatchObject({ animationId: null });
    expect(newAnimation).toEqual({ name: "Sleepy stars", prompt: "sleepy stars", recipe });
    vi.unstubAllGlobals();
  });

  it("sends no daily limit for an anytime badge and keeps the id when editing", async () => {
    renderEditor(existing());
    fireEvent.click(screen.getByLabelText("Anytime, no daily limit"));
    fireEvent.click(screen.getByRole("button", { name: "Save badge" }));
    await waitFor(() => expect(actions.saveBadgeAction).toHaveBeenCalled());
    expect(vi.mocked(actions.saveBadgeAction).mock.calls[0][0]).toMatchObject({
      id: existing().id,
      kind: "perennial",
      dailyLimit: null,
    });
  });

  it("locks level and category once the badge has been earned", () => {
    renderEditor(existing({ earned: true }));
    expect((screen.getByLabelText("Level") as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByLabelText("Category") as HTMLSelectElement).disabled).toBe(true);
    expect(screen.getByText(/fixed once a badge has been earned/)).toBeTruthy();
  });

  it("lets a level-up badge be restyled but not moved or deleted", () => {
    renderEditor(existing({ isRollup: true, level: 2, kind: "perennial", dailyLimit: null }));
    expect((screen.getByLabelText("Level") as HTMLSelectElement).disabled).toBe(true);
    expect((screen.getByLabelText("Category") as HTMLSelectElement).disabled).toBe(true);
    expect(screen.queryByLabelText("Anytime, no daily limit")).toBeNull();
    expect(screen.queryByRole("button", { name: "Delete badge" })).toBeNull();
  });

  it("asks before deleting, then archives", async () => {
    const onDone = vi.fn();
    renderEditor(existing(), vi.fn(), onDone);
    fireEvent.click(screen.getByRole("button", { name: "Delete badge" }));
    expect(actions.archiveBadgeAction).not.toHaveBeenCalled();
    const dialog = screen.getByRole("alertdialog");
    expect(dialog.textContent).toContain("In bed on time");
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete it" }));
    await waitFor(() => expect(actions.archiveBadgeAction).toHaveBeenCalledWith(existing().id));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });

  it("shows the service's sentence when a save fails", async () => {
    vi.mocked(actions.saveBadgeAction).mockResolvedValueOnce({ ok: false, message: "Give the badge a name." });
    renderEditor(null);
    fireEvent.click(screen.getByRole("button", { name: "Save badge" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Give the badge a name.");
  });
});
