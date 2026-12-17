"use client";
/**
 * Locks the grown-up view after 15 minutes without a touch or key press, so
 * an iPad handed back to a child doesn't stay unlocked. (The server session
 * expires on the same clock; this just makes the screen notice.)
 */
import { useEffect } from "react";
import { lockAction } from "@/app/auth-actions";

const IDLE_MS = 15 * 60_000;
const ACTIVITY = ["pointerdown", "keydown", "wheel", "touchstart"] as const;

export function IdleLock() {
  useEffect(() => {
    let timer = window.setTimeout(() => void lockAction(), IDLE_MS);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void lockAction(), IDLE_MS);
    };
    ACTIVITY.forEach((name) => window.addEventListener(name, reset, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      ACTIVITY.forEach((name) => window.removeEventListener(name, reset));
    };
  }, []);
  return null;
}
