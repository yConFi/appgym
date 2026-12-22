import { describe, expect, it } from "vitest";
import manifest from "./manifest";

describe("manifest", () => {
  it("installs Magnesia as a standalone Spanish app", () => {
    expect(manifest()).toMatchObject({
      name: "Magnesia",
      short_name: "Magnesia",
      lang: "es",
      display: "standalone",
      start_url: "/",
      scope: "/",
    });
  });

  it("lists the 192, 512 and maskable 512 icons", () => {
    expect(manifest().icons).toEqual([
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ]);
  });
});
