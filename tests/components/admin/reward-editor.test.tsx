// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PLASTIC } from "@/domain/colour";
import { SEED_ICONS } from "@/components/badge/icons";
import type { AdminReward } from "@/server/queries/admin";

vi.mock("@/app/parent/(authed)/admin/actions", () => ({
  saveRewardAction: vi.fn(async () => ({ ok: true, id: "55555555-5555-4555-8555-555555555555" })),
  archiveRewardAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/celebration/Celebration", () => ({
  Celebration: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
const { RewardEditor } = await import("@/components/admin/RewardEditor");
const actions = await import("@/app/parent/(authed)/admin/actions");

afterEach(() => {
  cleanup();
  vi.mocked(actions.saveRewardAction).mockClear();
  vi.mocked(actions.archiveRewardAction).mockClear();
});

const BEDTIME = { id: "11111111-1111-4111-8111-111111111111", name: "Bedtime", colour: "#7B3FF2" };
const MORNINGS = { id: "22222222-2222-4222-8222-222222222222", name: "Mornings", colour: "#1A7BFF" };
const TEETH = {
  id: "66666666-6666-4666-8666-666666666666",
  name: "Teeth first time",
  categoryId: BEDTIME.id,
  categoryName: "Bedtime",
  level: 1 as const,
  isRollup: false,
  kind: "daily" as const,
};
const LOST_TOOTH = {
  id: "88888888-8888-4888-8888-888888888888",
  name: "First lost tooth",
  categoryId: BEDTIME.id,
  categoryName: "Bedtime",
  level: 1 as const,
  isRollup: false,
  kind: "once" as const,
};

const movieNight: AdminReward = {
  id: "77777777-7777-4777-8777-777777777777",
  name: "Movie night pick",
  description: "You choose the film.",
  colour: PLASTIC.digger.base,
  iconSvg: SEED_ICONS.gift,
  iconPrompt: null,
  requiredCount: 5,
  repeatable: true,
  target: { type: "category", categoryId: BEDTIME.id, level: null },
  summary: "5 badges of any level in Bedtime · repeats",
  counting: "Counting badges earned since 1 Dec.",
};

const renderEditor = (reward: AdminReward | null, onSaved = vi.fn(), onDone = vi.fn()) =>
  render(
    <RewardEditor
      reward={reward}
      childName="Sam"
      categories={[BEDTIME, MORNINGS]}
      badges={[TEETH, LOST_TOOTH]}
      onSaved={onSaved}
      onDone={onDone}
    />,
  );

const save = () => fireEvent.click(screen.getByRole("button", { name: "Save reward" }));
const sent = () => vi.mocked(actions.saveRewardAction).mock.calls[0][0];

describe("<RewardEditor>", () => {
  it("saves a new reward counting a level in a category", async () => {
    const onSaved = vi.fn();
    renderEditor(null, onSaved);
    expect(screen.getByText("Unlocks when Sam has earned")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Reward name"), { target: { value: "Park trip" } });
    fireEvent.change(screen.getByLabelText("How many"), { target: { value: "2" } });
    fireEvent.change(screen.getByLabelText("What counts"), { target: { value: "level-2" } });
    fireEvent.change(screen.getByLabelText("In category"), { target: { value: MORNINGS.id } });
    save();
    await waitFor(() => expect(onSaved).toHaveBeenCalledWith("55555555-5555-4555-8555-555555555555"));
    expect(sent()).toEqual({
      name: "Park trip",
      description: "",
      colour: PLASTIC.digger.base,
      iconSvg: SEED_ICONS.gift,
      iconPrompt: null,
      requiredCount: 2,
      repeatable: false,
      target: { type: "category", categoryId: MORNINGS.id, level: 2 },
    });
  });

  it("explains which badges count: from now on for a new reward, since it was added for an existing one", () => {
    renderEditor(null);
    expect(screen.getByText("Only badges earned from now on count toward it.")).toBeTruthy();
    cleanup();
    renderEditor(movieNight);
    expect(screen.getByText("Counting badges earned since 1 Dec.")).toBeTruthy();
  });

  it("can count one specific badge, hiding the category", async () => {
    renderEditor(movieNight);
    fireEvent.change(screen.getByLabelText("What counts"), { target: { value: `badge:${TEETH.id}` } });
    expect(screen.queryByLabelText("In category")).toBeNull();
    save();
    await waitFor(() => expect(actions.saveRewardAction).toHaveBeenCalled());
    expect(sent()).toMatchObject({ id: movieNight.id, target: { type: "badge", badgeId: TEETH.id } });
  });

  it("locks the count at 1 for a one-time-only badge, which can never repeat", async () => {
    renderEditor(movieNight);
    fireEvent.change(screen.getByLabelText("What counts"), { target: { value: `badge:${LOST_TOOTH.id}` } });
    const howMany = screen.getByLabelText("How many") as HTMLInputElement;
    expect(howMany.value).toBe("1");
    expect(howMany.disabled).toBe(true);
    expect(screen.getByText("First lost tooth is one time only, so this reward unlocks the moment it's earned.")).toBeTruthy();
    expect(screen.queryByLabelText(/Earn it again/)).toBeNull();
    save();
    await waitFor(() => expect(actions.saveRewardAction).toHaveBeenCalled());
    expect(sent()).toMatchObject({ requiredCount: 1, repeatable: false, target: { type: "badge", badgeId: LOST_TOOTH.id } });
  });

  it("describes and toggles repeating", async () => {
    renderEditor(movieNight);
    const repeat = screen.getByLabelText("Earn it again every 5 badges") as HTMLInputElement;
    expect(repeat.checked).toBe(true);
    fireEvent.click(repeat);
    save();
    await waitFor(() => expect(actions.saveRewardAction).toHaveBeenCalled());
    expect(sent()).toMatchObject({ repeatable: false });
  });

  it("asks before deleting, then archives", async () => {
    const onDone = vi.fn();
    renderEditor(movieNight, vi.fn(), onDone);
    fireEvent.click(screen.getByRole("button", { name: "Delete reward" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete it" }));
    await waitFor(() => expect(actions.archiveRewardAction).toHaveBeenCalledWith(movieNight.id));
    await waitFor(() => expect(onDone).toHaveBeenCalled());
  });
});
