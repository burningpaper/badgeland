/**
 * Every icon Claude draws passes through here before it is saved, and it is
 * the only path an SVG takes into the database. We read the markup with a
 * small tokenizer and rebuild it from a short allowlist, so the stored string
 * can only ever be white shapes on the 100×100 grid. Anything not on the list
 * is dropped together with everything inside it (scripts, styles, links,
 * <defs>, images…), and markup we can't read is refused, never "repaired".
 *
 * Why no DOMPurify: on the server it needs jsdom, which failed to load on
 * Vercel's runtime and took every admin save down with it. The allowlist
 * rebuild was always the real guarantee — the output contains only our own
 * tags and attributes, with every value escaped — so a parser is all we need.
 */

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

type SvgNode = { tag: string; attrs: Map<string, string>; children: SvgNode[] };

export function sanitizeIconSvg(raw: string): string {
  if (raw.length > MAX_LENGTH) throw new InvalidSvgError(`The icon is over ${MAX_LENGTH} characters.`);

  const svg = findFirst(parse(raw), "svg");
  if (!svg) throw new InvalidSvgError("That isn't an SVG icon.");
  if (!isHundredGrid(svg.attrs.get("viewbox"))) {
    throw new InvalidSvgError("Icons must be drawn on a 0 0 100 100 viewBox.");
  }

  const counter = { drawable: 0 };
  const body = svg.children.map((child) => serialise(child, counter)).join("");
  if (counter.drawable === 0) throw new InvalidSvgError("The icon has nothing to draw.");
  return `${ROOT}${body}</svg>`;
}

// ---------- Reading ----------

/** Comments, CDATA, <?…?> and <!…>, closing tags, and opening tags with their attributes. */
const TOKEN =
  /<!--[\s\S]*?-->|<!\[CDATA\[[\s\S]*?\]\]>|<[?!][^>]*>|<\/\s*([A-Za-z][\w:.-]*)\s*>|<([A-Za-z][\w:.-]*)((?:\s+[^\s=/>]+(?:\s*=\s*(?:"[^"]*"|'[^']*'|[^\s"'=<>`]+))?)*)\s*(\/?)>/g;
const ATTRIBUTE = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;

/** Build a tree of elements. Text is ignored; a stray "<" means markup we can't read. */
function parse(raw: string): SvgNode[] {
  const top: SvgNode = { tag: "#document", attrs: new Map(), children: [] };
  const open: SvgNode[] = [top];
  let readUpTo = 0;

  for (const match of raw.matchAll(TOKEN)) {
    refuseStrayMarkup(raw.slice(readUpTo, match.index));
    readUpTo = match.index + match[0].length;
    const [, closing, opening, attributes, selfClosing] = match;
    if (closing) closeTag(open, closing.toLowerCase());
    if (!opening) continue;
    const node: SvgNode = { tag: opening.toLowerCase(), attrs: readAttributes(attributes ?? ""), children: [] };
    open[open.length - 1].children.push(node);
    if (!selfClosing) open.push(node);
  }
  refuseStrayMarkup(raw.slice(readUpTo));
  return top.children; // anything still open is closed by the end of the input
}

function refuseStrayMarkup(text: string): void {
  if (text.includes("<")) throw new InvalidSvgError("That SVG couldn't be read.");
}

/** Close the nearest open element with this name; a closing tag that matches nothing is ignored. */
function closeTag(open: SvgNode[], tag: string): void {
  for (let i = open.length - 1; i > 0; i--) {
    if (open[i].tag === tag) {
      open.length = i;
      return;
    }
  }
}

function readAttributes(source: string): Map<string, string> {
  const attrs = new Map<string, string>();
  for (const [, name, double, single, bare] of source.matchAll(ATTRIBUTE)) {
    const key = name.toLowerCase();
    if (!attrs.has(key)) attrs.set(key, decodeEntities(double ?? single ?? bare ?? ""));
  }
  return attrs;
}

function decodeEntities(value: string): string {
  const named: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
  return value.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (whole, entity: string) => {
    const lower = entity.toLowerCase();
    if (lower.startsWith("#x")) return String.fromCodePoint(parseInt(lower.slice(2), 16));
    if (lower.startsWith("#")) return String.fromCodePoint(parseInt(lower.slice(1), 10));
    return named[lower] ?? whole;
  });
}

function findFirst(nodes: SvgNode[], tag: string): SvgNode | undefined {
  for (const node of nodes) {
    if (node.tag === tag) return node;
    const found = findFirst(node.children, tag);
    if (found) return found;
  }
  return undefined;
}

function isHundredGrid(viewBox: string | undefined): boolean {
  if (!viewBox) return false;
  const numbers = viewBox.trim().split(/[\s,]+/).map(Number);
  return numbers.length === 4 && numbers.every((n, i) => n === [0, 0, 100, 100][i]);
}

// ---------- Writing ----------

/** Rebuild one element from the allowlist: no colours, no unknown tags or attributes. */
function serialise(node: SvgNode, counter: { drawable: number }): string {
  if (!CHILD_TAGS.includes(node.tag)) return "";
  if (DRAWABLE.includes(node.tag)) counter.drawable += 1;

  const attrs = CHILD_ATTRS.filter((name) => node.attrs.has(name))
    .map((name) => ` ${name}="${escapeAttribute(node.attrs.get(name)!)}"`)
    .join("");
  if (node.tag !== "g") return `<${node.tag}${attrs}/>`;
  const inner = node.children.map((child) => serialise(child, counter)).join("");
  return `<g${attrs}>${inner}</g>`;
}

function escapeAttribute(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
