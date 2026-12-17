import { describe, expect, it } from "vitest";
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
