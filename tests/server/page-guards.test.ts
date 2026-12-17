/**
 * Next renders a page segment even when its layout redirects, and layouts
 * don't re-run on client navigation, so a check in the layout alone can let
 * an expired session (or a forgotten iPad) keep reading pages. Each protected
 * page therefore gets its database handle through a guard that checks first.
 */
import { readdirSync, readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

function pagesUnder(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return pagesUnder(full);
    return entry.name === "page.tsx" ? [full] : [];
  });
}

const areas = [
  { name: "grown-up", dir: "src/app/parent/(authed)", guard: "parentDb()" },
  { name: "child", dir: "src/app/(child)", guard: "deviceDb()" },
];

describe.each(areas)("$name pages", ({ dir, guard }) => {
  const pages = pagesUnder(path.join(process.cwd(), dir));

  it("exist", () => expect(pages.length).toBeGreaterThan(0));

  it.each(pages.map((page) => [path.relative(process.cwd(), page), page]))(
    `%s checks access itself before reading data`,
    (_name, page) => {
      const source = readFileSync(page, "utf8");
      expect(source).not.toMatch(/\brequestDb\(/);
      if (/\w+Db\(\)/.test(source)) expect(source).toContain(guard);
    },
  );
});
