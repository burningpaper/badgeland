// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Badge } from "@/components/badge/Badge";
import { SEED_ICONS } from "@/components/badge/icons";

const outer = (container: HTMLElement) => container.querySelector(".b") as HTMLElement;

describe("<Badge>", () => {
  it("shapes the badge by level", () => {
    const shapes = ([1, 2, 3] as const).map((level) => {
      const { container } = render(<Badge level={level} colour="#7B3FF2" iconSvg={SEED_ICONS.moon} size={80} />);
      return outer(container).style.getPropertyValue("--r");
    });
    expect(shapes).toEqual(["50%", "28%", "50% 50% 50% 50% / 38% 38% 62% 62%"]);
  });

  it("paints the plastic triple for its colour and sizes the lip to size/16", () => {
    const { container } = render(<Badge level={1} colour="#7B3FF2" iconSvg={null} size={160} />);
    const style = outer(container).style;
    expect(style.getPropertyValue("--a")).toBe("#B592FF");
    expect(style.getPropertyValue("--b")).toBe("#7B3FF2");
    expect(style.getPropertyValue("--c")).toBe("#4A1FB0");
    expect(style.getPropertyValue("--s")).toBe("160px");
    expect(style.getPropertyValue("--d")).toBe("10px");
  });

  it("shows a locked badge in Locked Grey with a padlock, whatever its colour", () => {
    const { container } = render(<Badge level={1} colour="#1FB34A" iconSvg={SEED_ICONS.heart} locked size={80} />);
    expect(outer(container).style.getPropertyValue("--b")).toBe("#5B628A");
    expect(container.innerHTML).toContain(SEED_ICONS.lock.match(/d="([^"]+)"/)![1]);
    expect(container.innerHTML).not.toContain(SEED_ICONS.heart.match(/d="([^"]+)"/)![1]);
  });

  it("falls back to a star when there is no icon yet", () => {
    const { container } = render(<Badge level={1} colour="#1A7BFF" iconSvg={null} size={80} />);
    expect(container.innerHTML).toContain(SEED_ICONS.star.match(/d="([^"]+)"/)![1]);
  });

  it("is labelled for screen readers when given a label, hidden otherwise", () => {
    const labelled = render(<Badge level={1} colour="#1A7BFF" iconSvg={null} size={80} label="In bed on time" />);
    expect(labelled.getByRole("img", { name: "In bed on time" })).toBeTruthy();
    const plain = render(<Badge level={1} colour="#1A7BFF" iconSvg={null} size={80} />);
    expect(outer(plain.container).getAttribute("aria-hidden")).toBe("true");
  });
});
