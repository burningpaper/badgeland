// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { PendingCelebration } from "@/server/queries/child";
import { PREBUILT } from "@/celebration/prebuilt";

const calls: string[] = [];
const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
vi.mock("@/app/(child)/actions", () => ({
  collectAwardAction: vi.fn(async (id: string) => (calls.push(`collect ${id}`), { ok: true })),
  celebrateUnlockAction: vi.fn(async (id: string) => (calls.push(`celebrate ${id}`), { ok: true })),
}));
vi.mock("@/celebration/sound", () => ({ playSound: vi.fn((name: string) => calls.push(`sound ${name}`)) }));
vi.mock("@/celebration/Celebration", () => ({
  Celebration: ({ children }: { children: React.ReactNode }) => <div data-testid="celebration">{children}</div>,
}));
const { CollectOverlay } = await import("@/components/CollectOverlay");
const actions = await import("@/app/(child)/actions");

afterEach(() => {
  cleanup();
  calls.length = 0;
  refresh.mockClear();
});

const badge = (id: string, name: string, level: 1 | 2): PendingCelebration => ({
  kind: "badge",
  awardId: id,
  name,
  description: "Be in bed before the timer runs out.",
  level,
  colour: "#7B3FF2",
  iconSvg: null,
  categoryName: "Bedtime",
  recipe: PREBUILT.find((p) => p.levelHint === level)!.recipe,
  nextHint: "2 more for a Level 2 badge",
});
const reward: PendingCelebration = {
  kind: "reward",
  unlockId: "u1",
  name: "Movie night pick",
  description: "You choose the film.",
  colour: "#FF7A1A",
  iconSvg: null,
  reasonLabel: "You earned 5 Bedtime badges",
};

describe("<CollectOverlay>", () => {
  it("walks through badge, level-up and reward, saving each in order, then closes", async () => {
    render(<CollectOverlay items={[badge("a1", "In bed on time", 1), badge("a2", "Bedtime Level 2", 2), reward]} />);

    expect(screen.getByRole("dialog", { name: "You earned a badge!" })).toBeTruthy();
    expect(screen.getByText("In bed on time")).toBeTruthy();
    expect(screen.getByText("2 more for a Level 2 badge")).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Collect" })));

    expect(screen.getByText("Bedtime Level 2")).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Collect" })));

    expect(screen.getByRole("dialog", { name: "Reward unlocked!" })).toBeTruthy();
    expect(screen.getByText("You earned 5 Bedtime badges")).toBeTruthy();
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Hooray!" })));

    expect(calls.filter((c) => !c.startsWith("sound"))).toEqual(["collect a1", "collect a2", "celebrate u1"]);
    expect(calls.filter((c) => c.startsWith("sound"))).toEqual(["sound chime", "sound drumroll", "sound fanfare"]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(refresh).toHaveBeenCalled();
  });

  it("stays put and says so when saving fails, so the child can tap again", async () => {
    vi.mocked(actions.collectAwardAction).mockResolvedValueOnce({ ok: false, message: "Something went wrong. Please try again." });
    render(<CollectOverlay items={[badge("a1", "In bed on time", 1)]} />);
    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Collect" })));
    expect(screen.getByRole("alert").textContent).toContain("try again");
    expect(screen.getByText("In bed on time")).toBeTruthy();

    await act(async () => fireEvent.click(screen.getByRole("button", { name: "Collect" })));
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("renders nothing when there is nothing to collect", () => {
    const { container } = render(<CollectOverlay items={[]} />);
    expect(container.innerHTML).toBe("");
  });
});
