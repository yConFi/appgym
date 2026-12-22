import { existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import sharp from "sharp";
import { describe, expect, it } from "vitest";

const path = (name: string) => fileURLToPath(new URL(`../../public/icons/${name}`, import.meta.url));

describe("committed icons", () => {
  it.each([
    ["apple-touch-icon.png", 180],
    ["icon-192.png", 192],
    ["icon-512.png", 512],
    ["icon-maskable-512.png", 512],
  ])("%s is %i px square", async (name, size) => {
    expect(existsSync(path(name))).toBe(true);
    const { width, height, format } = await sharp(path(name)).metadata();
    expect([format, width, height]).toEqual(["png", size, size]);
  });

  it("gives iOS an opaque apple-touch-icon", async () => {
    expect((await sharp(path("apple-touch-icon.png")).metadata()).hasAlpha).toBe(false);
  });

  it("keeps the maskable artwork inside the central safe zone", async () => {
    const { data, info } = await sharp(path("icon-maskable-512.png"))
      .raw()
      .toBuffer({ resolveWithObject: true });
    const background = data.subarray(0, info.channels);
    let artwork = 0;
    let outside = 0;
    for (let y = 0; y < info.height; y++) {
      for (let x = 0; x < info.width; x++) {
        const at = (y * info.width + x) * info.channels;
        if (background.equals(data.subarray(at, at + info.channels))) continue;
        artwork++;
        if (Math.hypot(x + 0.5 - 256, y + 0.5 - 256) > 512 * 0.4) outside++;
      }
    }
    expect(artwork).toBeGreaterThan(5000);
    expect(outside).toBe(0);
  });
});
