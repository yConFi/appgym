import { afterEach, expect, it, vi } from "vitest";
import { sessionStore } from "./storage";

afterEach(() => {
  sessionStore.removeItem("key");
  vi.unstubAllGlobals();
});

it("keeps in memory only what localStorage refuses, and prefers it over an older value", () => {
  const items = new Map([["key", "old"]]);
  const setItem = vi.fn((key: string, value: string) => void items.set(key, value));
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem,
    removeItem: (key: string) => void items.delete(key),
  });

  setItem.mockImplementationOnce(() => {
    throw new Error("QuotaExceededError");
  });
  sessionStore.setItem("key", "new");
  expect(items.get("key")).toBe("old");
  expect(sessionStore.getItem("key")).toBe("new");

  sessionStore.setItem("key", "newer");
  expect(items.get("key")).toBe("newer");
  items.set("key", "from another tab");
  expect(sessionStore.getItem("key")).toBe("from another tab");

  sessionStore.removeItem("key");
  expect(items.size).toBe(0);
  expect(sessionStore.getItem("key")).toBeNull();
});
