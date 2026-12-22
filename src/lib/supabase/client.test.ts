import { afterEach, beforeEach, expect, it, vi } from "vitest";

const url = "http://127.0.0.1:1";

/** Loads the module as a build with these variables would. */
async function load(url: string, key: string) {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
  return import("./client");
}

const logged = vi.spyOn(console, "error").mockImplementation(() => {});

beforeEach(() => {
  vi.resetModules();
  logged.mockClear();
});
afterEach(() => vi.unstubAllEnvs());

it("has no client while configuration is missing", async () => {
  const { getSupabase, isConfigured } = await load("", "");
  expect(isConfigured).toBe(false);
  expect(getSupabase()).toBeNull();
});

it("refuses a secret key without printing it", async () => {
  const { getSupabase, isConfigured } = await load(url, "sb_secret_do_not_print");
  expect(isConfigured).toBe(false);
  expect(getSupabase()).toBeNull();
  expect(JSON.stringify(logged.mock.calls)).toMatch(/secret key/);
  expect(JSON.stringify(logged.mock.calls)).not.toContain("do_not_print");
});

it.each([
  "project.supabase.co",
  "http://",
  "localhost:54321",
  "https://project.supabase.co,",
  "https://project.supabase.co/rest/v1/",
])(
  "treats the malformed URL %s as missing configuration",
  async (malformed) => {
    const { getSupabase, isConfigured } = await load(malformed, "sb_publishable_x");
    expect(isConfigured).toBe(false);
    expect(getSupabase()).toBeNull();
  },
);

it("creates one client and reuses it", async () => {
  const { getSupabase, isConfigured } = await load(url, "sb_publishable_x");
  expect(isConfigured).toBe(true);
  expect(getSupabase()).not.toBeNull();
  expect(getSupabase()).toBe(getSupabase());
});
