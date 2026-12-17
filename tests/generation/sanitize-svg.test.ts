import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { InvalidSvgError, sanitizeIconSvg } from "@/generation/sanitize-svg";
import { SEED_ICONS, SEED_ICON_KEYS } from "@/components/badge/icons";

const ROOT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="#fff">';
const wrap = (inner: string, attrs = 'viewBox="0 0 100 100"') => `<svg xmlns="http://www.w3.org/2000/svg" ${attrs}>${inner}</svg>`;
const CIRCLE = '<circle cx="50" cy="50" r="30"/>';

describe("sanitizeIconSvg", () => {
  it("always emits the white 100×100 root", () => {
    const out = sanitizeIconSvg(wrap(CIRCLE, 'viewBox="0 0 100 100" width="400" height="400" fill="red"'));
    expect(out.startsWith(ROOT)).toBe(true);
    expect(out).toContain('<circle cx="50" cy="50" r="30"/>');
    expect(out.endsWith("</svg>")).toBe(true);
  });

  it("removes scripts, event handlers and links", () => {
    const out = sanitizeIconSvg(
      wrap(`<script>alert(1)</script><a href="javascript:alert(1)"><path d="M0 0 L10 10"/></a><path d="M1 1 L9 9" onload="alert(1)"/>`),
    );
    expect(out).not.toMatch(/script|alert|onload|href|<a/i);
    expect(out).toContain('<path d="M1 1 L9 9"/>');
  });

  it("removes external images and <use> references", () => {
    const out = sanitizeIconSvg(wrap(`<image href="http://evil.example/x.png"/><use href="#a"/>${CIRCLE}`));
    expect(out).not.toMatch(/image|use|evil|href/i);
  });

  it("rejects a drawing on any other grid instead of rescaling it", () => {
    expect(() => sanitizeIconSvg(wrap(CIRCLE, 'viewBox="0 0 24 24"'))).toThrow(InvalidSvgError);
    expect(() => sanitizeIconSvg(wrap(CIRCLE, ""))).toThrow(InvalidSvgError);
  });

  it("rejects input over 20 000 characters", () => {
    const huge = wrap(CIRCLE).padEnd(20_001, " ");
    expect(() => sanitizeIconSvg(huge)).toThrow(InvalidSvgError);
  });

  it("rejects an icon with nothing to draw", () => {
    expect(() => sanitizeIconSvg(wrap("<g></g>"))).toThrow(InvalidSvgError);
    expect(() => sanitizeIconSvg("not an svg at all")).toThrow(InvalidSvgError);
  });

  it("strips colour from children so every icon is a white silhouette", () => {
    const out = sanitizeIconSvg(wrap('<g fill="blue"><path d="M0 0 L5 5" fill="#E8212E" stroke="black" fill-rule="evenodd"/></g>'));
    expect(out).toContain('<g><path d="M0 0 L5 5" fill-rule="evenodd"/></g>');
    expect(out).not.toMatch(/#E8212E|blue|black|stroke/);
  });

  it("keeps attribute values safely quoted", () => {
    const out = sanitizeIconSvg(wrap('<path d="M0 0&quot; onload=&quot;x" />'));
    expect(out).not.toMatch(/"\s*onload=/);
  });

  it.each(SEED_ICON_KEYS)("passes the %s seed icon through with its shape intact", (key) => {
    const out = sanitizeIconSvg(SEED_ICONS[key]);
    const d = SEED_ICONS[key].match(/ d="([^"]+)"/)![1];
    expect(out.startsWith(ROOT)).toBe(true);
    expect(out).toContain(`d="${d}"`);
  });
});

describe("sanitizeIconSvg without a DOM library", () => {
  it("loads anywhere the server runs: no jsdom or DOMPurify (jsdom crashed on Vercel's runtime)", () => {
    const source = readFileSync(path.join(process.cwd(), "src/generation/sanitize-svg.ts"), "utf8");
    expect(source).not.toMatch(/from ["'](isomorphic-dompurify|dompurify|jsdom)["']/);
    const pkg = JSON.parse(readFileSync(path.join(process.cwd(), "package.json"), "utf8"));
    expect(Object.keys(pkg.dependencies)).not.toContain("isomorphic-dompurify");
  });

  it("drops comments, CDATA, processing instructions and doctypes", () => {
    const out = sanitizeIconSvg(
      `<?xml version="1.0"?><!DOCTYPE svg><svg viewBox="0 0 100 100"><!-- <script>alert(1)</script> --><![CDATA[<script>alert(2)</script>]]>${CIRCLE}</svg>`,
    );
    expect(out).toBe(`${ROOT}${CIRCLE}</svg>`);
  });

  it("drops whatever is inside a tag it doesn't allow, so nothing hidden gets drawn", () => {
    const out = sanitizeIconSvg(
      wrap(`<defs><path id="x" d="M9 9"/></defs><style>path{fill:red}</style><foreignObject><div onclick="x"></div></foreignObject><a><circle r="5"/></a>${CIRCLE}`),
    );
    expect(out).toBe(`${ROOT}${CIRCLE}</svg>`);
  });

  it("copes with odd but harmless markup: capitals, single quotes, spacing, unclosed groups", () => {
    const out = sanitizeIconSvg(`<SVG viewBox='0 0 100 100'><G transform = 'rotate(45 50 50)'><Rect x='10' y='10' width='20' height='20'></Rect><circle cx="50" cy="50" r="30">`);
    expect(out).toBe(`${ROOT}<g transform="rotate(45 50 50)"><rect x="10" y="10" width="20" height="20"/><circle cx="50" cy="50" r="30"/></g></svg>`);
  });

  it("ignores a nested <svg> and anything inside it", () => {
    const out = sanitizeIconSvg(wrap(`<svg viewBox="0 0 10 10"><path d="M1 1"/></svg>${CIRCLE}`));
    expect(out).toBe(`${ROOT}${CIRCLE}</svg>`);
  });

  it("refuses markup that never closes a tag", () => {
    expect(() => sanitizeIconSvg(`<svg viewBox="0 0 100 100"><circle cx="50"`)).toThrow(InvalidSvgError);
  });
});

describe("sanitizeIconSvg under fuzzing", () => {
  const TAG = "(?:path|circle|ellipse|rect|polygon)";
  const ATTR = '(?: (?:d|cx|cy|r|rx|ry|x|y|width|height|points|transform|fill-rule)="[^"<>]*")*';
  const SAFE_OUTPUT = new RegExp(`^${ROOT.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(?:<${TAG}${ATTR}/>|<g${ATTR}>|</g>)*</svg>$`);
  const PIECES = [
    "<script>alert(1)</script>", '<a href="javascript:x">', "</a>", "<g>", "</g>", '<g transform="scale(2)">', CIRCLE,
    '<path d="M1 1 L9 9" onload="x"/>', "<!--", "-->", "<![CDATA[", "]]>", '"', "'", "<", ">", "/>", "&quot;", "&#60;",
    '<image href="http://evil"/>', "<style>*{}</style>", "<defs>", "</defs>", '<rect x="1" y="2" width="3" height="4"/>',
    "<svg viewBox='0 0 100 100'>", "</svg>", " onclick=alert(1) ", "<foreignObject>", "</foreignObject>", "\u0000",
  ];
  let seed = 20261217;
  const random = (n: number) => {
    seed = (seed * 1103515245 + 12345) % 2 ** 31;
    return seed % n;
  };

  it("only ever returns allowlisted markup, or refuses", () => {
    let accepted = 0;
    for (let i = 0; i < 3000; i++) {
      const parts = Array.from({ length: 1 + random(12) }, () => PIECES[random(PIECES.length)]);
      const input = `<svg viewBox="0 0 100 100">${parts.join("")}${random(2) ? CIRCLE : ""}</svg>`;
      try {
        const out = sanitizeIconSvg(input);
        accepted++;
        expect(out, input).toMatch(SAFE_OUTPUT);
      } catch (error) {
        expect(error, input).toBeInstanceOf(InvalidSvgError);
      }
    }
    expect(accepted).toBeGreaterThan(300); // the fuzz really exercised the accepting path
  });
});
