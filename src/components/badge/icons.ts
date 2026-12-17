/**
 * The ten starter silhouettes from the Claude Design file. They set the icon
 * contract every generated icon must follow: solid white shapes on a 100×100
 * viewBox, no strokes, no gradients. Plain data, safe to import anywhere.
 */
export type SeedIconKey =
  | "rocket"
  | "train"
  | "car"
  | "dino"
  | "planet"
  | "star"
  | "moon"
  | "heart"
  | "lock"
  | "gift";

const PATHS: Record<SeedIconKey, { d: string; transform?: string }> = {
  rocket: {
    d: "M50 8 C66 22 70 44 66 66 H34 C30 44 34 22 50 8 Z M34 50 L18 72 L34 68 Z M66 50 L82 72 L66 68 Z M42 70 L50 92 L58 70 Z M58 36 a8 8 0 1 0 -16 0 a8 8 0 1 0 16 0 Z",
    transform: "rotate(30 50 50)",
  },
  train: {
    d: "M12 28 H38 V68 H12 Z M30 42 H78 V68 H30 Z M62 27 H72 V45 H62 Z M58 22 H76 V29 H58 Z M78 53 L93 68 L78 68 Z M33 74 a9 9 0 1 1 -18 0 a9 9 0 1 1 18 0 Z M57 74 a9 9 0 1 1 -18 0 a9 9 0 1 1 18 0 Z M79 74 a9 9 0 1 1 -18 0 a9 9 0 1 1 18 0 Z M18 34 V46 H32 V34 Z",
  },
  car: {
    d: "M26 52 L37 30 H65 L78 52 Z M8 59 a11 11 0 0 1 11-11 H81 a11 11 0 0 1 11 11 v2 a11 11 0 0 1-11 11 H19 a11 11 0 0 1-11-11 Z M40 74 a10 10 0 1 1 -20 0 a10 10 0 1 1 20 0 Z M80 74 a10 10 0 1 1 -20 0 a10 10 0 1 1 20 0 Z M40 35 L33 48 H49 V35 Z M55 35 V48 H70 L63 35 Z",
  },
  dino: {
    d: "M34 47 L40 29 L47 43 Z M46 44 L54 25 L62 43 Z M61 44 L68 31 L73 48 Z M76 58 a26 16 0 1 1 -52 0 a26 16 0 1 1 52 0 Z M94 62 a11 7.5 0 1 1 -22 0 a11 7.5 0 1 1 22 0 Z M28 52 L27 68 L4 42 Z M34 66 H44 V85 H34 Z M57 66 H67 V85 H57 Z",
  },
  planet: {
    d: "M74 50 a24 24 0 1 1 -48 0 a24 24 0 1 1 48 0 Z M94.2 33.9 A47 15 -20 1 1 5.8 66.1 A47 15 -20 1 1 94.2 33.9 Z M86.6 36.7 A39 7 -20 1 0 13.4 63.3 A39 7 -20 1 0 86.6 36.7 Z",
  },
  star: { d: "M50 8 L62 36 L92 38 L69 58 L76 88 L50 72 L24 88 L31 58 L8 38 L38 36 Z" },
  moon: { d: "M72 64 A32 32 0 1 1 44 16 A26 26 0 0 0 72 64 Z", transform: "rotate(-15 50 50)" },
  heart: { d: "M50 86 C20 64 10 48 10 34 A20 20 0 0 1 50 28 A20 20 0 0 1 90 34 C90 48 80 64 50 86 Z" },
  lock: {
    d: "M30 48 V36 a20 20 0 0 1 40 0 V48 Z M26 46 H74 V84 H26 Z M40 47 H60 V36 a10 10 0 0 0 -20 0 Z M55 65 a5 5 0 1 0 -10 0 a5 5 0 1 0 10 0 Z",
  },
  gift: {
    d: "M14 44 H86 V88 H14 Z M8 28 H92 V46 H8 Z M50 28 C40 8 18 10 24 24 C27 30 40 28 50 28 Z M50 28 C60 8 82 10 76 24 C73 30 60 28 50 28 Z M45 28 V88 H55 V28 Z",
  },
};

function toSvg({ d, transform }: { d: string; transform?: string }): string {
  const t = transform ? ` transform="${transform}"` : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" fill="#fff"><path d="${d}"${t}/></svg>`;
}

export const SEED_ICONS = Object.fromEntries(
  Object.entries(PATHS).map(([key, path]) => [key, toSvg(path)]),
) as Record<SeedIconKey, string>;

export const SEED_ICON_KEYS = Object.keys(PATHS) as SeedIconKey[];
