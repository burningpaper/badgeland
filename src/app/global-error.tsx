"use client";
/**
 * The last resort, when even the root layout fails. It renders its own
 * document without the app's stylesheet, so it carries its own small styles.
 */
import { useEffect } from "react";

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error("[app] root layout failed", error);
  }, [error]);

  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100dvh", display: "grid", placeItems: "center", background: "#F5F6FB", color: "#1B1F4B", fontFamily: "system-ui, sans-serif", textAlign: "center" }}>
        <main style={{ padding: 24 }}>
          <title>Badgeworld</title>
          <h1 style={{ fontSize: 32, margin: "0 0 12px" }}>Something went wrong</h1>
          <p style={{ fontSize: 17, margin: "0 0 20px", color: "#555B85" }}>Your badges and rewards are safe. Please try again.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{ font: "inherit", fontWeight: 800, fontSize: 17, padding: "12px 24px", borderRadius: 14, border: 0, background: "#FFC914", color: "#1B1F4B", boxShadow: "0 5px 0 #C98A00", cursor: "pointer" }}
          >
            Try again
          </button>
        </main>
      </body>
    </html>
  );
}
