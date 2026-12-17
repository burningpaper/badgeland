/**
 * "Plastic" colours. Every badge is drawn from three tones of one colour:
 * a highlight (top-left gloss), the base, and a shadow (the lip underneath).
 * The six design colours come with hand-picked triples; any custom colour gets
 * a triple derived by nudging its lightness, so it still looks like toy plastic.
 */
export type PlasticTriple = { highlight: string; base: string; shadow: string };
export type PlasticKey = "fire" | "sunshine" | "rocket" | "dino" | "digger" | "galaxy" | "locked";

export const PLASTIC: Record<PlasticKey, PlasticTriple & { name: string }> = {
  fire: { name: "Fire Engine", highlight: "#FF7A6E", base: "#E8212E", shadow: "#A30F1E" },
  sunshine: { name: "Sunshine", highlight: "#FFE680", base: "#FFC914", shadow: "#C98A00" },
  rocket: { name: "Rocket Blue", highlight: "#6DB3FF", base: "#1A7BFF", shadow: "#0B48B8" },
  dino: { name: "Dino Green", highlight: "#6FE58C", base: "#1FB34A", shadow: "#0E7A2E" },
  digger: { name: "Digger Orange", highlight: "#FFB070", base: "#FF7A1A", shadow: "#C24E00" },
  galaxy: { name: "Galaxy Purple", highlight: "#B592FF", base: "#7B3FF2", shadow: "#4A1FB0" },
  locked: { name: "Locked Grey", highlight: "#8C93B5", base: "#5B628A", shadow: "#3A4066" },
};

/** The colours a parent can pick from (grey is reserved for locked badges). */
export const PICKABLE: PlasticKey[] = ["galaxy", "rocket", "dino", "fire", "digger", "sunshine"];

const HEX = /^#[0-9a-f]{6}$/i;

export function isHexColour(value: string): boolean {
  return HEX.test(value);
}

export function plasticTriple(baseHex: string): PlasticTriple {
  if (!isHexColour(baseHex)) throw new Error(`Not a #RRGGBB colour: ${baseHex}`);
  const base = baseHex.toUpperCase();
  const designed = Object.values(PLASTIC).find((p) => p.base === base);
  if (designed) return { highlight: designed.highlight, base: designed.base, shadow: designed.shadow };

  const [h, s, l] = hexToHsl(base);
  return {
    highlight: hslToHex(h, s, Math.min(0.92, l * 1.35 + 0.08)),
    base,
    shadow: hslToHex(h, s, Math.max(0.08, l * 0.7)),
  };
}

function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255);
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h =
    max === r ? ((g - b) / d + (g < b ? 6 : 0)) / 6 : max === g ? ((b - r) / d + 2) / 6 : ((r - g) / d + 4) / 6;
  return [h, s, l];
}

function hslToHex(h: number, s: number, l: number): string {
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  const channel = (t: number) => {
    const tt = t < 0 ? t + 1 : t > 1 ? t - 1 : t;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const toHex = (v: number) =>
    Math.round(v * 255)
      .toString(16)
      .padStart(2, "0");
  const [r, g, b] = s === 0 ? [l, l, l] : [channel(h + 1 / 3), channel(h), channel(h - 1 / 3)];
  return `#${toHex(r)}${toHex(g)}${toHex(b)}`.toUpperCase();
}
