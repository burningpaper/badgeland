// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ColourPicker } from "@/components/admin/ColourPicker";
import { PLASTIC } from "@/domain/colour";

afterEach(cleanup);

const checked = (name: string) => (screen.getByRole("radio", { name }) as HTMLInputElement).checked;

describe("ColourPicker", () => {
  it("offers the six plastic colours and marks the chosen one", () => {
    render(<ColourPicker value={PLASTIC.rocket.base} onChange={() => {}} />);
    const swatches = screen.getAllByRole("radio");
    expect(swatches.map((s) => s.getAttribute("aria-label"))).toEqual([
      "Galaxy Purple",
      "Rocket Blue",
      "Dino Green",
      "Fire Engine",
      "Digger Orange",
      "Sunshine",
      "Custom colour",
    ]);
    expect(checked("Rocket Blue")).toBe(true);
  });

  it("reports the swatch's colour when one is picked", () => {
    const onChange = vi.fn();
    render(<ColourPicker value={PLASTIC.rocket.base} onChange={onChange} />);
    fireEvent.click(screen.getByRole("radio", { name: "Dino Green" }));
    expect(onChange).toHaveBeenCalledWith(PLASTIC.dino.base);
  });

  it("warns that white icons are hard to see on Sunshine", () => {
    const { rerender } = render(<ColourPicker value={PLASTIC.rocket.base} onChange={() => {}} />);
    expect(screen.queryByText("White icons are hard to see on yellow")).toBeNull();
    rerender(<ColourPicker value={PLASTIC.sunshine.base} onChange={() => {}} />);
    expect(screen.getByText("White icons are hard to see on yellow")).toBeTruthy();
  });

  it("accepts a custom colour and marks it as custom", () => {
    const onChange = vi.fn();
    const { rerender } = render(<ColourPicker value={PLASTIC.rocket.base} onChange={onChange} />);
    fireEvent.change(screen.getByLabelText("Choose a custom colour"), { target: { value: "#123456" } });
    expect(onChange).toHaveBeenCalledWith("#123456");
    rerender(<ColourPicker value="#123456" onChange={onChange} />);
    expect(checked("Custom colour")).toBe(true);
    expect(checked("Rocket Blue")).toBe(false);
  });
});
