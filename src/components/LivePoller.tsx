"use client";
/**
 * Keeps the child's screen in step with the parent's phone. Every few
 * seconds it asks the server for one number — the state version, which every
 * change bumps — and only when that number moves does it refresh the page.
 * It rests while the screen is hidden and checks at once when it comes back.
 */
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";

type Props = { intervalMs?: number; initialVersion?: number };

export function LivePoller({ intervalMs = 4000, initialVersion }: Props) {
  const router = useRouter();
  const known = useRef<number | undefined>(initialVersion);

  useEffect(() => {
    let stopped = false;

    const check = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        const response = await fetch("/api/state", { cache: "no-store" });
        if (!response.ok) throw new Error(`state check returned ${response.status}`);
        const { version } = (await response.json()) as { version: number };
        if (stopped) return;
        if (known.current !== undefined && version !== known.current) router.refresh();
        known.current = version;
      } catch (error) {
        // Offline for a moment is normal on a family iPad; try again next tick.
        console.warn("[live] state check failed", error);
      }
    };

    const timer = window.setInterval(check, intervalMs);
    const onVisible = () => document.visibilityState === "visible" && void check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      stopped = true;
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [intervalMs, router]);

  return null;
}
