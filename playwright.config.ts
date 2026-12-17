/**
 * End-to-end journeys on the device Badgeworld is made for: an iPad, in
 * both orientations, in WebKit. The tests run one at a time against a dev
 * server with its own throwaway PGlite database; each journey resets it to
 * a known scenario through a route that only exists when BADGEWORLD_E2E=1.
 */
import { randomBytes } from "node:crypto";
import { defineConfig } from "@playwright/test";

const PORT = 3400;
const ipad = { browserName: "webkit" as const, hasTouch: true, deviceScaleFactor: 2 };

export default defineConfig({
  testDir: "tests/e2e",
  fullyParallel: false,
  workers: 1,
  timeout: 90_000,
  expect: { timeout: 15_000 },
  reporter: [["list"]],
  use: { baseURL: `http://localhost:${PORT}`, trace: "retain-on-failure" },
  projects: [
    { name: "ipad-landscape", use: { ...ipad, viewport: { width: 1180, height: 820 } } },
    { name: "ipad-portrait", use: { ...ipad, viewport: { width: 820, height: 1180 } } },
  ],
  webServer: {
    command: `rm -rf .data/e2e-pglite && next dev -p ${PORT}`,
    url: `http://localhost:${PORT}/setup`,
    reuseExistingServer: false,
    timeout: 180_000,
    env: {
      BADGEWORLD_E2E: "1",
      PGLITE_DIR: ".data/e2e-pglite",
      // A fresh signing key per run: e2e cookies are throwaway.
      SESSION_SECRET: randomBytes(32).toString("hex"),
      ANTHROPIC_API_KEY: "",
    },
  },
});
