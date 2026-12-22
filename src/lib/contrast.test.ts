import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { palette } from "./palette";

function luminance(hex: string) {
  const [r, g, b] = [1, 3, 5].map((start) => {
    const channel = parseInt(hex.slice(start, start + 2), 16) / 255;
    return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string) {
  const [high, low] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

describe.each(["light", "dark"] as const)("%s theme contrast (AA)", (mode) => {
  const colors = palette[mode];
  it.each([
    ["text on background", colors.text, colors.bg],
    ["text on panel", colors.text, colors.panel],
    ["text on action", colors.onAction, colors.action],
  ])("%s reaches 4.5:1", (_pair, foreground, background) => {
    expect(contrast(foreground, background)).toBeGreaterThanOrEqual(4.5);
  });
});

describe("palette", () => {
  it("matches the design table", () => {
    expect(palette).toEqual({
      light: {
        bg: "#EAE5EF",
        panel: "#FBFAFC",
        text: "#2E1B36",
        action: "#5A2A6B",
        onAction: "#FFFFFF",
        pending: "#C3B5CB",
      },
      dark: {
        bg: "#2B1A33",
        panel: "#402B4B",
        text: "#F3EFF6",
        action: "#EFE6F4",
        onAction: "#2B1A33",
        pending: "#6B5277",
      },
    });
  });

  it("is what globals.css declares", () => {
    const css = readFileSync(new URL("../app/globals.css", import.meta.url), "utf8");
    const declared = [...css.matchAll(/--([a-z-]+):\s*light-dark\((#\w{6}),\s*(#\w{6})\)/g)].map(
      ([, name, light, dark]) => [name, light.toUpperCase(), dark.toUpperCase()],
    );
    const expected = Object.keys(palette.light).map((key) => {
      const name = key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);
      const token = key as keyof typeof palette.light;
      return [name, palette.light[token], palette.dark[token]];
    });
    expect(declared).toEqual(expected);
  });
});
