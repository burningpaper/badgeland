// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PREBUILT } from "@/celebration/prebuilt";
import { PLASTIC } from "@/domain/colour";
import type { AdminCategory, AnimationOption, LevelCelebrationView } from "@/server/queries/admin";

vi.mock("@/app/parent/(authed)/admin/actions", () => ({
  saveCategoryAction: vi.fn(async () => ({ ok: true, id: "99999999-9999-4999-8999-999999999999" })),
  archiveCategoryAction: vi.fn(async () => ({ ok: true })),
  saveLevelsAction: vi.fn(async () => ({ ok: true })),
  changePasscodeAction: vi.fn(async () => ({ ok: true })),
  saveHouseholdAction: vi.fn(async () => ({ ok: true })),
  forgetDeviceAction: vi.fn(async () => ({ ok: true })),
}));
vi.mock("@/celebration/Celebration", () => ({
  Celebration: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
const { CategoryList } = await import("@/components/admin/CategoryList");
const { LevelsPanel } = await import("@/components/admin/LevelsPanel");
const { HouseholdSettings } = await import("@/components/admin/HouseholdSettings");
const actions = await import("@/app/parent/(authed)/admin/actions");

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

const category = (over: Partial<AdminCategory>): AdminCategory => ({
  id: "11111111-1111-4111-8111-111111111111",
  name: "Bedtime",
  colour: PLASTIC.galaxy.base,
  badgeCount: 4,
  l1ToL2: 5,
  l2ToL3: 4,
  recentPerDay: 2,
  ...over,
});
const BEDTIME = category({});
const MORNINGS = category({
  id: "22222222-2222-4222-8222-222222222222",
  name: "Mornings",
  colour: PLASTIC.rocket.base,
  recentPerDay: 0,
});
const animations: AnimationOption[] = PREBUILT.map((p, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i}`,
  name: p.name,
  levelHint: p.levelHint,
  source: "prebuilt",
  recipe: p.recipe,
}));
const celebrations: LevelCelebrationView[] = [
  { level: 2, animationId: animations[2].id, animationName: animations[2].name, prompt: null },
  { level: 3, animationId: animations[5].id, animationName: animations[5].name, prompt: null },
];

describe("<CategoryList>", () => {
  it("adds a category in the first plastic colour not already used", async () => {
    render(<CategoryList categories={[BEDTIME, MORNINGS]} />);
    fireEvent.change(screen.getByLabelText("New category name"), { target: { value: "Kindness" } });
    fireEvent.click(screen.getByRole("button", { name: "Add category" }));
    await waitFor(() =>
      expect(actions.saveCategoryAction).toHaveBeenCalledWith({ name: "Kindness", colour: PLASTIC.dino.base }),
    );
  });

  it("invites the first category when there are none", () => {
    render(<CategoryList categories={[]} />);
    expect(screen.getByText("Add your first category")).toBeTruthy();
  });

  it("offers Save only once a category has changed", async () => {
    render(<CategoryList categories={[BEDTIME]} />);
    expect(screen.queryByRole("button", { name: "Save Bedtime" })).toBeNull();
    fireEvent.change(screen.getByLabelText("Bedtime name"), { target: { value: "Night-time" } });
    fireEvent.click(screen.getByRole("button", { name: "Save Bedtime" }));
    await waitFor(() =>
      expect(actions.saveCategoryAction).toHaveBeenCalledWith({ id: BEDTIME.id, name: "Night-time", colour: BEDTIME.colour }),
    );
  });

  it("warns that deleting a category takes its badges and rewards with it", async () => {
    render(<CategoryList categories={[BEDTIME]} />);
    fireEvent.click(screen.getByRole("button", { name: "Delete Bedtime" }));
    expect(screen.getByRole("alertdialog").textContent).toMatch(/4 badges/);
    fireEvent.click(screen.getByRole("button", { name: "Yes, delete it" }));
    await waitFor(() => expect(actions.archiveCategoryAction).toHaveBeenCalledWith(BEDTIME.id));
  });
});

describe("<LevelsPanel>", () => {
  it("explains that Level 1 badges are swapped but still count", () => {
    render(<LevelsPanel categories={[BEDTIME]} celebrations={celebrations} animations={animations} />);
    expect(
      screen.getByText(/Level 1 badges are swapped for a Level 2 when you have enough. They still count toward rewards./),
    ).toBeTruthy();
  });

  it("forecasts for the category being edited and follows the numbers", () => {
    render(<LevelsPanel categories={[BEDTIME, MORNINGS]} celebrations={celebrations} animations={animations} />);
    expect(screen.getByText(/At about 2 Bedtime badges a day, the first Level 2 lands in 3 days/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Bedtime: Level 1 badges for a Level 2"), { target: { value: "8" } });
    expect(screen.getByText(/the first Level 2 lands in 4 days/)).toBeTruthy();
    fireEvent.focus(screen.getByLabelText("Mornings: Level 2 badges for a Level 3"));
    expect(screen.getByText(/Once Mornings badges start coming in/)).toBeTruthy();
  });

  it("saves every category's counts and both celebrations together", async () => {
    render(<LevelsPanel categories={[BEDTIME, MORNINGS]} celebrations={celebrations} animations={animations} />);
    fireEvent.change(screen.getByLabelText("Mornings: Level 2 badges for a Level 3"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("Level 3 celebration"), { target: { value: animations[4].id } });
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() =>
      expect(actions.saveLevelsAction).toHaveBeenCalledWith(
        [
          { categoryId: BEDTIME.id, l1ToL2: 5, l2ToL3: 4 },
          { categoryId: MORNINGS.id, l1ToL2: 5, l2ToL3: 3 },
        ],
        [
          { level: 2, animationId: animations[2].id },
          { level: 3, animationId: animations[4].id },
        ],
      ),
    );
  });
});

describe("<LevelsPanel> generation", () => {
  it("stores a generated level-up celebration when the levels are saved", async () => {
    const recipe = PREBUILT[5].recipe;
    vi.stubGlobal("fetch", vi.fn(async () => new Response(JSON.stringify({ recipe }), { status: 200 })));
    render(<LevelsPanel categories={[BEDTIME]} celebrations={celebrations} animations={animations} />);
    fireEvent.change(screen.getAllByLabelText("Describe the celebration")[1], { target: { value: "fireworks and a fanfare" } });
    fireEvent.click(screen.getAllByRole("button", { name: "Generate" })[1]);
    await waitFor(() => expect((screen.getByLabelText("Level 3 celebration") as HTMLSelectElement).value).toBe("new"));
    fireEvent.click(screen.getByRole("button", { name: "Save changes" }));
    await waitFor(() => expect(actions.saveLevelsAction).toHaveBeenCalled());
    expect(vi.mocked(actions.saveLevelsAction).mock.calls[0][1]).toEqual([
      { level: 2, animationId: animations[2].id },
      { level: 3, newAnimation: { name: "Fireworks and a fanfare", prompt: "fireworks and a fanfare", recipe } },
    ]);
    vi.unstubAllGlobals();
  });
});

describe("<HouseholdSettings>", () => {
  // Passed in from the server so both renders list the same zones (Node and Safari know different sets).
  const ZONES = ["America/New_York", "Europe/London"];
  const devices = [{ id: "88888888-8888-4888-8888-888888888888", label: "iPad", detail: "Paired 3 Dec" }];

  it("shows the child's name and timezone and saves changes to them", async () => {
    render(<HouseholdSettings devices={devices} childName="Sam" timezone="Europe/London" timezones={ZONES} />);
    const name = screen.getByLabelText("Child's name") as HTMLInputElement;
    const zone = screen.getByLabelText("Timezone") as HTMLSelectElement;
    expect(name.value).toBe("Sam");
    expect(zone.value).toBe("Europe/London");
    expect([...zone.options].map((o) => o.value)).toEqual(ZONES);
    fireEvent.change(name, { target: { value: "Samuel" } });
    fireEvent.change(zone, { target: { value: "America/New_York" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() =>
      expect(actions.saveHouseholdAction).toHaveBeenCalledWith({ childName: "Samuel", timezone: "America/New_York" }),
    );
    expect((await screen.findByRole("status")).textContent).toMatch(/Saved/);
  });

  it("changes the passcode given the current one and the new one typed twice", async () => {
    render(<HouseholdSettings devices={devices} childName="Sam" timezone="Europe/London" timezones={ZONES} />);
    fireEvent.change(screen.getByLabelText("Current passcode"), { target: { value: "13579" } });
    fireEvent.change(screen.getByLabelText("New passcode"), { target: { value: "24680" } });
    fireEvent.change(screen.getByLabelText("Type it again"), { target: { value: "24680" } });
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    await waitFor(() => expect(actions.changePasscodeAction).toHaveBeenCalledWith("13579", "24680", "24680"));
    expect((await screen.findByRole("status")).textContent).toMatch(/Passcode changed/);
  });

  it("asks before forgetting a paired device", async () => {
    render(<HouseholdSettings devices={devices} childName="Sam" timezone="Europe/London" timezones={ZONES} />);
    fireEvent.click(screen.getByRole("button", { name: "Forget iPad" }));
    fireEvent.click(screen.getByRole("button", { name: "Yes, forget it" }));
    await waitFor(() => expect(actions.forgetDeviceAction).toHaveBeenCalledWith(devices[0].id));
  });
});
