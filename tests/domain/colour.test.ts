import { describe, expect, it } from "vitest";
import { PLASTIC, plasticTriple } from "@/domain/colour";

const HEX = /^#[0-9A-F]{6}$/;
const lightness = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  return (Math.max(r, g, b) + Math.min(r, g, b)) / 2;
};

describe("PLASTIC palette", () => {
  it("matches the design notes exactly", () => {
    expect(PLASTIC).toEqual({
      fire: { name: "Fire Engine", highlight: "#FF7A6E", base: "#E8212E", shadow: "#A30F1E" },
      sunshine: { name: "Sunshine", highlight: "#FFE680", base: "#FFC914", shadow: "#C98A00" },
      rocket: { name: "Rocket Blue", highlight: "#6DB3FF", base: "#1A7BFF", shadow: "#0B48B8" },
      dino: { name: "Dino Green", highlight: "#6FE58C", base: "#1FB34A", shadow: "#0E7A2E" },
      digger: { name: "Digger Orange", highlight: "#FFB070", base: "#FF7A1A", shadow: "#C24E00" },
      galaxy: { name: "Galaxy Purple", highlight: "#B592FF", base: "#7B3FF2", shadow: "#4A1FB0" },
      locked: { name: "Locked Grey", highlight: "#8C93B5", base: "#5B628A", shadow: "#3A4066" },
    });
  });
});

describe("plasticTriple", () => {
  it("returns the designed triple for a palette colour", () => {
    expect(plasticTriple("#7B3FF2")).toEqual({ highlight: "#B592FF", base: "#7B3FF2", shadow: "#4A1FB0" });
  });

  it("is case-insensitive for palette colours", () => {
    expect(plasticTriple("#1a7bff").shadow).toBe("#0B48B8");
  });

  it("derives a lighter highlight and darker shadow for a custom colour", () => {
    const triple = plasticTriple("#00A0A0");
    expect(triple.base).toBe("#00A0A0");
    expect(triple.highlight).toMatch(HEX);
    expect(triple.shadow).toMatch(HEX);
    expect(lightness(triple.highlight)).toBeGreaterThan(lightness("#00A0A0"));
    expect(lightness(triple.shadow)).toBeLessThan(lightness("#00A0A0"));
  });

  it("rejects something that is not a colour", () => {
    expect(() => plasticTriple("purple")).toThrow();
  });
});
