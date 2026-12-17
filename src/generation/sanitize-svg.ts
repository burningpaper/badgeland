/**
 * Every icon Claude draws passes through here before it is saved, and it is
 * the only path an SVG takes into the database. DOMPurify does the hostile
 * part (scripts, handlers, links, external references); we then rebuild the
 * markup from a short allowlist so the stored string can only ever be white
 * shapes on the 100×100 grid. Anything else is refused, never "repaired".
 */
import DOMPurify from "isomorphic-dompurify";

export class InvalidSvgError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "InvalidSvgError";
  }
}

const MAX_LENGTH = 20_000;
const DRAWABLE = ["path", "circle", "ellipse", "rect", "polygon"];
const CHILD_TAGS = ["g", ...DRAWABLE];
const CHILD_ATTRS = ["d", "cx", "cy", "r", "rx", "ry", "x", "y", "width", "height", "points", "transform", "fill-rule"];
const ROOT = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="#fff">';

export function sanitizeIconSvg(raw: string): string {
  if (raw.length > MAX_LENGTH) throw new InvalidSvgError(`The icon is over ${MAX_LENGTH} characters.`);

  const fragment = DOMPurify.sanitize(raw, {
    ALLOWED_TAGS: ["svg", ...CHILD_TAGS],
    ALLOWED_ATTR: ["viewBox", ...CHILD_ATTRS],
    RETURN_DOM_FRAGMENT: true,
  });
  const svg = fragment?.querySelector("svg");
  if (!svg) throw new InvalidSvgError("That isn't an SVG icon.");
  if (!isHundredGrid(svg.getAttribute("viewBox"))) {
    throw new InvalidSvgError("Icons must be drawn on a 0 0 100 100 viewBox.");
  }

  const counter = { drawable: 0 };
  const body = Array.from(svg.children).map((child) => serialise(child, counter)).join("");
  if (counter.drawable === 0) throw new InvalidSvgError("The icon has nothing to draw.");
  return `${ROOT}${body}</svg>`;
}

function isHundredGrid(viewBox: string | null): boolean {
  if (!viewBox) return false;
  const numbers = viewBox.trim().split(/[\s,]+/).map(Number);
  return numbers.length === 4 && numbers.every((n, i) => n === [0, 0, 100, 100][i]);
}

/** Rebuild one element from the allowlist: no colours, no unknown tags or attributes. */
function serialise(element: Element, counter: { drawable: number }): string {
  const tag = element.localName.toLowerCase();
  if (!CHILD_TAGS.includes(tag)) return "";
  if (DRAWABLE.includes(tag)) counter.drawable += 1;

  const attrs = CHILD_ATTRS.filter((name) => element.hasAttribute(name))
    .map((name) => ` ${name}="${escapeAttribute(element.getAttribute(name)!)}"`)
    .join("");
  if (tag !== "g") return `<${tag}${attrs}/>`;
  const inner = Array.from(element.children).map((child) => serialise(child, counter)).join("");
  return `<g${attrs}>${inner}</g>`;
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
