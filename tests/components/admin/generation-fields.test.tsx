// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { PREBUILT } from "@/celebration/prebuilt";
import { SEED_ICONS } from "@/components/badge/icons";
import type { AnimationOption } from "@/server/queries/admin";

vi.mock("@/celebration/Celebration", () => ({
  Celebration: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("@/celebration/sound", () => ({ playSound: vi.fn() }));
const { IconField } = await import("@/components/admin/IconField");
const { AnimationField, NEW_ANIMATION } = await import("@/components/admin/AnimationField");

const GENERATED_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="#fff"><circle cx="50" cy="50" r="30"/></svg>';

function stubFetch(status: number, body: unknown) {
  const fetchMock = vi.fn(async (...args: unknown[]) => {
    void args;
    return new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
  });
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}
const sentBody = (fetchMock: ReturnType<typeof stubFetch>) => JSON.parse((fetchMock.mock.calls[0][1] as RequestInit).body as string);

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

const iconField = (onIconChange = vi.fn(), iconPrompt: string | null = null) =>
  render(
    <IconField
      iconSvg={SEED_ICONS.star}
      iconPrompt={iconPrompt}
      colour="#7B3FF2"
      level={1}
      context={{ name: "In bed on time", description: "Be in bed before the timer." }}
      onIconChange={onIconChange}
      onColourChange={vi.fn()}
    />,
  );

describe("<IconField> generation", () => {
  it("asks Claude for an icon from the description and uses it", async () => {
    const fetchMock = stubFetch(200, { svg: GENERATED_SVG });
    const onIconChange = vi.fn();
    iconField(onIconChange);
    expect((screen.getByRole("button", { name: "Generate" }) as HTMLButtonElement).disabled).toBe(true);
    fireEvent.change(screen.getByLabelText("Icon: describe it"), { target: { value: "Ringed planet with stars" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() => expect(onIconChange).toHaveBeenCalledWith(GENERATED_SVG, "Ringed planet with stars"));
    expect(fetchMock.mock.calls[0][0]).toBe("/api/generate/icon");
    expect(sentBody(fetchMock)).toEqual({
      name: "In bed on time",
      description: "Be in bed before the timer.",
      prompt: "Ringed planet with stars",
    });
  });

  it("offers Try again once an icon has been generated", () => {
    iconField(vi.fn(), "Ringed planet");
    expect((screen.getByLabelText("Icon: describe it") as HTMLInputElement).value).toBe("Ringed planet");
    expect((screen.getByRole("button", { name: "Try again" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("shows the route's sentence when generation fails, keeping the old icon", async () => {
    stubFetch(422, { message: "Claude couldn't draw that one. Try describing it differently." });
    const onIconChange = vi.fn();
    iconField(onIconChange);
    fireEvent.change(screen.getByLabelText("Icon: describe it"), { target: { value: "Something odd" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect((await screen.findByRole("alert")).textContent).toBe(
      "Claude couldn't draw that one. Try describing it differently.",
    );
    expect(onIconChange).not.toHaveBeenCalled();
  });

  it("says so when the server can't be reached", async () => {
    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new TypeError("Failed to fetch"))));
    iconField();
    fireEvent.change(screen.getByLabelText("Icon: describe it"), { target: { value: "Rocket" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/couldn't reach Badgeworld/i);
  });
});

const animations: AnimationOption[] = PREBUILT.map((p, i) => ({
  id: `00000000-0000-4000-8000-00000000000${i}`,
  name: p.name,
  levelHint: p.levelHint,
  source: "prebuilt",
  recipe: p.recipe,
}));
const recipe = PREBUILT[3].recipe;

describe("<AnimationField> generation", () => {
  const preview = { title: "Badge", colour: "#7B3FF2", level: 2 as const, iconSvg: null };

  it("asks Claude for a celebration at this level and hands it back unsaved", async () => {
    const fetchMock = stubFetch(200, { recipe });
    const onGenerated = vi.fn();
    render(
      <AnimationField
        animations={animations}
        value={animations[0].id}
        generated={null}
        onChange={vi.fn()}
        onGenerated={onGenerated}
        preview={preview}
      />,
    );
    fireEvent.change(screen.getByLabelText("Describe the celebration"), { target: { value: "teal starburst, drum roll" } });
    fireEvent.click(screen.getByRole("button", { name: "Generate" }));
    await waitFor(() =>
      expect(onGenerated).toHaveBeenCalledWith({ name: "Teal starburst, drum roll", prompt: "teal starburst, drum roll", recipe }),
    );
    expect(fetchMock.mock.calls[0][0]).toBe("/api/generate/animation");
    expect(sentBody(fetchMock)).toEqual({ prompt: "teal starburst, drum roll", level: 2 });
  });

  it("lists a generated celebration as new until it is saved", () => {
    render(
      <AnimationField
        animations={animations}
        value={NEW_ANIMATION}
        generated={{ name: "Teal starburst", prompt: "teal starburst", recipe }}
        onChange={vi.fn()}
        onGenerated={vi.fn()}
        preview={preview}
      />,
    );
    const select = screen.getByLabelText("Animation") as HTMLSelectElement;
    expect(select.value).toBe(NEW_ANIMATION);
    expect(select.selectedOptions[0].textContent).toBe("New: Teal starburst");
  });
});
