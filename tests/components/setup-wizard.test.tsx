// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SetupWizard } from "@/components/auth/SetupWizard";
import type { KeypadState } from "@/app/auth-actions";

afterEach(cleanup);

const enter = (code: string) =>
  code.split("").forEach((d) => fireEvent.click(screen.getByRole("button", { name: `Digit ${d}` })));

describe("<SetupWizard>", () => {
  it("collects the name, the code and its confirmation, then submits them together", async () => {
    const action = vi.fn<(prev: KeypadState, form: FormData) => Promise<KeypadState>>(async () => ({ message: null }));
    render(<SetupWizard action={action} />);

    fireEvent.change(screen.getByLabelText("Child's first name"), { target: { value: "Sam" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("heading", { name: "Choose a grown-up code" })).toBeTruthy();
    enter("24680");
    expect(screen.getByRole("heading", { name: "Enter it once more" })).toBeTruthy();
    await act(async () => enter("24680"));

    expect(action).toHaveBeenCalledTimes(1);
    const form = action.mock.calls[0][1];
    expect(form.get("childName")).toBe("Sam");
    expect(form.get("code")).toBe("24680");
    expect(form.get("confirm")).toBe("24680");
    expect(typeof form.get("timezone")).toBe("string");
  });

  it("will not move on without a name", () => {
    render(<SetupWizard action={vi.fn()} />);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    expect(screen.getByRole("alert").textContent).toBe("Please enter a name.");
    expect(screen.queryByRole("heading", { name: "Choose a grown-up code" })).toBeNull();
  });

  it("goes back to choosing the code when the server says no", async () => {
    const action = vi.fn(async (): Promise<KeypadState> => ({ message: "Those two codes don't match. Try again." }));
    render(<SetupWizard action={action} />);
    fireEvent.change(screen.getByLabelText("Child's first name"), { target: { value: "Sam" } });
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    enter("11111");
    await act(async () => enter("22222"));

    expect(screen.getByRole("heading", { name: "Choose a grown-up code" })).toBeTruthy();
    expect(screen.getByRole("alert").textContent).toBe("Those two codes don't match. Try again.");
  });
});
