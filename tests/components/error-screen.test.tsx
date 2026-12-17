// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { ErrorScreen } from "@/components/ErrorScreen";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("<ErrorScreen>", () => {
  it("logs the error with its digest and offers Try again", () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const retry = vi.fn();
    const error = Object.assign(new Error("db down"), { digest: "abc123" });
    render(<ErrorScreen error={error} retry={retry} area="parent" />);
    expect(log).toHaveBeenCalledWith("[parent] page failed", "abc123", error);
    expect(screen.getByRole("heading", { name: "Something went wrong" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(retry).toHaveBeenCalled();
  });

  it("speaks gently to the child", () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    render(<ErrorScreen error={new Error("x")} retry={vi.fn()} area="child" />);
    expect(screen.getByRole("heading", { name: "Oops! Something wobbled." })).toBeTruthy();
    expect(screen.queryByText(/x/)).toBeNull();
  });
});
