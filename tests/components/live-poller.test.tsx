// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, render } from "@testing-library/react";

const refresh = vi.fn();
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));
const { LivePoller } = await import("@/components/LivePoller");

let version = 1;
let visibility: DocumentVisibilityState = "visible";
const fetchMock = vi.fn(async () => new Response(JSON.stringify({ version }), { status: 200 }));

beforeEach(() => {
  vi.useFakeTimers();
  version = 1;
  visibility = "visible";
  refresh.mockClear();
  fetchMock.mockClear();
  vi.stubGlobal("fetch", fetchMock);
  Object.defineProperty(document, "visibilityState", { configurable: true, get: () => visibility });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const tick = async (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

describe("<LivePoller>", () => {
  it("refreshes the page when the state version moves on", async () => {
    render(<LivePoller intervalMs={4000} initialVersion={1} />);
    await tick(4000);
    expect(fetchMock).toHaveBeenCalledWith("/api/state", expect.objectContaining({ cache: "no-store" }));
    expect(refresh).not.toHaveBeenCalled();

    version = 2;
    await tick(4000);
    expect(refresh).toHaveBeenCalledTimes(1);
    await tick(4000);
    expect(refresh).toHaveBeenCalledTimes(1); // same version again: nothing to do
  });

  it("stays quiet while the screen is hidden and checks straight away when it comes back", async () => {
    render(<LivePoller intervalMs={4000} initialVersion={1} />);
    visibility = "hidden";
    await tick(12000);
    expect(fetchMock).not.toHaveBeenCalled();

    version = 5;
    visibility = "visible";
    await act(async () => void document.dispatchEvent(new Event("visibilitychange")));
    await tick(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(refresh).toHaveBeenCalledTimes(1);
  });

  it("keeps polling after a failed request", async () => {
    render(<LivePoller intervalMs={4000} initialVersion={1} />);
    fetchMock.mockRejectedValueOnce(new Error("offline"));
    await tick(4000);
    version = 3;
    await tick(4000);
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
