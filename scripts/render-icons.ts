/**
 * `npm run icons` — redraw every app icon from the one master, src/app/icon.svg.
 *
 * Browsers take the SVG directly, but an iPhone home screen only accepts a PNG
 * (apple-icon.png), Android reads PNGs from the manifest, and old tab strips
 * still ask for favicon.ico. Rather than hand-export those, we let headless
 * WebKit (the browser the iPad tests already use) paint the SVG at each size
 * and save what it sees. The outputs are committed, so a build never needs a
 * browser.
 */
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { webkit } from "@playwright/test";

const MASTER = "src/app/icon.svg";

const PNGS: { path: string; size: number }[] = [
  { path: "src/app/apple-icon.png", size: 180 },
  { path: "public/icons/icon-192.png", size: 192 },
  { path: "public/icons/icon-512.png", size: 512 },
];
const ICO_SIZES = [16, 32, 48];

async function main() {
  const svg = await readFile(MASTER, "utf8");
  const browser = await webkit.launch();
  try {
    const page = await browser.newPage();
    const render = async (size: number) => {
      await page.setViewportSize({ width: size, height: size });
      await page.setContent(
        `<style>html,body{margin:0}svg{display:block;width:${size}px;height:${size}px}</style>${svg}`,
      );
      return page.screenshot({ clip: { x: 0, y: 0, width: size, height: size } });
    };

    await mkdir("public/icons", { recursive: true });
    for (const { path, size } of PNGS) {
      await writeFile(path, await render(size));
      console.log(`Wrote ${path} (${size}×${size})`);
    }

    const icoImages = [];
    for (const size of ICO_SIZES) icoImages.push({ size, png: await render(size) });
    await writeFile("src/app/favicon.ico", packIco(icoImages));
    console.log(`Wrote src/app/favicon.ico (${ICO_SIZES.join(", ")})`);
  } finally {
    await browser.close();
  }
}

/** An ICO file is a tiny directory of images; modern ICOs may hold PNGs as-is. */
function packIco(images: { size: number; png: Buffer }[]): Buffer {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0); // reserved
  header.writeUInt16LE(1, 2); // type: icon
  header.writeUInt16LE(images.length, 4);

  const entries: Buffer[] = [];
  let offset = 6 + images.length * 16;
  for (const { size, png } of images) {
    const entry = Buffer.alloc(16);
    entry.writeUInt8(size % 256, 0); // width (0 means 256)
    entry.writeUInt8(size % 256, 1); // height
    entry.writeUInt8(0, 2); // palette colours
    entry.writeUInt8(0, 3); // reserved
    entry.writeUInt16LE(1, 4); // colour planes
    entry.writeUInt16LE(32, 6); // bits per pixel
    entry.writeUInt32LE(png.length, 8);
    entry.writeUInt32LE(offset, 12);
    entries.push(entry);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

main().then(
  () => process.exit(0),
  (error) => {
    console.error("Rendering the icons failed:", error);
    process.exit(1);
  },
);
