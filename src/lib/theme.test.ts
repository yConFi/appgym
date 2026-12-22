import { afterEach, describe, expect, it, vi } from "vitest";
import { palette } from "./palette";
import {
  applyTheme,
  parseTheme,
  readStoredTheme,
  storeTheme,
  THEME_STORAGE_KEY,
  themeInitScript,
} from "./theme";

type FakeElement = {
  attributes: Map<string, string>;
  setAttribute(name: string, value: string): void;
  removeAttribute(name: string): void;
  getAttribute(name: string): string | null;
  remove(): void;
};

/** Just enough of the DOM for the theme code: <html>, <head> and its override meta. */
function fakeDocument() {
  const head: FakeElement[] = [];
  const element = (): FakeElement => {
    const attributes = new Map<string, string>();
    const self: FakeElement = {
      attributes,
      setAttribute: (name, value) => void attributes.set(name, value),
      removeAttribute: (name) => void attributes.delete(name),
      getAttribute: (name) => attributes.get(name) ?? null,
      remove: () => void head.splice(head.indexOf(self), 1),
    };
    return self;
  };
  return {
    documentElement: element(),
    head: { prepend: (child: FakeElement) => void head.unshift(child) },
    createElement: element,
    querySelector: () => head.find((el) => el.attributes.has("data-theme-override")) ?? null,
    metas: head,
  };
}

const storageWith = (value: string | null) => ({
  getItem: (key: string) => (key === "magnesia.theme" ? value : null),
});

const brokenStorage = {
  getItem: () => {
    throw new Error("blocked");
  },
  setItem: () => {
    throw new Error("blocked");
  },
};

afterEach(() => vi.unstubAllGlobals());

describe("parseTheme", () => {
  it("keeps the three valid values", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme("light")).toBe("light");
    expect(parseTheme("system")).toBe("system");
  });

  it("falls back to system for missing or unknown values", () => {
    expect(parseTheme(null)).toBe("system");
    expect(parseTheme("x")).toBe("system");
  });
});

describe("stored theme", () => {
  it("uses the magnesia.theme key", () => {
    const setItem = vi.fn();
    vi.stubGlobal("localStorage", { setItem });
    storeTheme("dark");
    expect(THEME_STORAGE_KEY).toBe("magnesia.theme");
    expect(setItem).toHaveBeenCalledWith("magnesia.theme", "dark");
  });

  it("tolerates a localStorage that throws", () => {
    vi.stubGlobal("localStorage", brokenStorage);
    expect(() => storeTheme("dark")).not.toThrow();
    expect(readStoredTheme()).toBe("system");
  });
});

describe("applyTheme", () => {
  it("overrides the system with data-theme and a winning theme-color", () => {
    const doc = fakeDocument();
    vi.stubGlobal("document", doc);
    applyTheme("dark", palette.light.bg, palette.dark.bg);
    applyTheme("light", palette.light.bg, palette.dark.bg);
    expect(doc.documentElement.getAttribute("data-theme")).toBe("light");
    expect(doc.metas).toHaveLength(1);
    expect(doc.metas[0].getAttribute("name")).toBe("theme-color");
    expect(doc.metas[0].getAttribute("content")).toBe(palette.light.bg);
  });

  it("removes every override for system", () => {
    const doc = fakeDocument();
    vi.stubGlobal("document", doc);
    applyTheme("dark", palette.light.bg, palette.dark.bg);
    applyTheme("system", palette.light.bg, palette.dark.bg);
    expect(doc.documentElement.getAttribute("data-theme")).toBeNull();
    expect(doc.metas).toHaveLength(0);
  });
});

describe("themeInitScript", () => {
  const run = (storage: unknown) => {
    const doc = fakeDocument();
    new Function("localStorage", "document", themeInitScript)(storage, doc);
    return doc;
  };

  it("applies the stored theme before React loads", () => {
    const doc = run(storageWith("dark"));
    expect(doc.documentElement.getAttribute("data-theme")).toBe("dark");
    expect(doc.metas[0].getAttribute("content")).toBe(palette.dark.bg);
  });

  it("leaves the system in charge without a valid stored theme", () => {
    for (const value of [null, "system", "x"]) {
      expect(run(storageWith(value)).documentElement.getAttribute("data-theme")).toBeNull();
    }
  });

  it("does not throw when localStorage does", () => {
    expect(() => run(brokenStorage)).not.toThrow();
  });
});
