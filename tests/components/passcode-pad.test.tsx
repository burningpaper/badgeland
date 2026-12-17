// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { PasscodePad } from "@/components/ui/PasscodePad";

afterEach(cleanup);

const tap = (digit: string) => fireEvent.click(screen.getByRole("button", { name: `Digit ${digit}` }));

describe("<PasscodePad>", () => {
  it("reports the code once five digits are entered", () => {
    const onComplete = vi.fn();
    render(<PasscodePad onComplete={onComplete} />);
    ["2", "4", "6", "8"].forEach(tap);
    expect(onComplete).not.toHaveBeenCalled();
    tap("0");
    expect(onComplete).toHaveBeenCalledWith("24680");
  });

  it("deletes the last digit and clears everything", () => {
    const onComplete = vi.fn();
    render(<PasscodePad onComplete={onComplete} />);
    ["1", "2", "3"].forEach(tap);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(screen.getByRole("img", { name: "2 of 5 digits entered" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear" }));
    expect(screen.getByRole("img", { name: "0 of 5 digits entered" })).toBeTruthy();
    ["9", "8", "7", "6", "5"].forEach(tap);
    expect(onComplete).toHaveBeenCalledWith("98765");
  });

  it("accepts a physical keyboard", () => {
    const onComplete = vi.fn();
    render(<PasscodePad onComplete={onComplete} />);
    for (const key of ["1", "3", "5", "Backspace", "5", "7", "9"]) fireEvent.keyDown(window, { key });
    expect(onComplete).toHaveBeenCalledWith("13579");
  });

  it("shows an error message and starts again after a failed attempt", () => {
    const { rerender } = render(<PasscodePad key={0} onComplete={() => {}} />);
    ["1", "1", "1", "1", "1"].forEach(tap);
    rerender(<PasscodePad key={1} onComplete={() => {}} error="That's not it. Try again." />);
    expect(screen.getByRole("alert").textContent).toBe("That's not it. Try again.");
    expect(screen.getByRole("img", { name: "0 of 5 digits entered" })).toBeTruthy();
  });

  it("keeps every digit when taps arrive faster than renders", async () => {
    const onComplete = vi.fn();
    render(<PasscodePad onComplete={onComplete} />);
    await act(async () => ["1", "2", "3", "4", "5", "6"].forEach(tap));
    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith("12345");
  });

  it("ignores taps while disabled", () => {
    const onComplete = vi.fn();
    render(<PasscodePad onComplete={onComplete} disabled />);
    ["1", "2", "3", "4", "5"].forEach(tap);
    expect(onComplete).not.toHaveBeenCalled();
  });
});
