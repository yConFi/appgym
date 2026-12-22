import { expect, test } from "vitest";

import { readPublicEnv } from "./env";

const url = "https://x.supabase.co";

test("returns null when a value is missing or blank", () => {
  expect(readPublicEnv({ NEXT_PUBLIC_SUPABASE_URL: url })).toBeNull();
  expect(
    readPublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: " ",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "k",
    }),
  ).toBeNull();
});

test("rejects a secret key", () => {
  expect(() =>
    readPublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_secret_x",
    }),
  ).toThrow(/secret key/);
});

test("returns the url and key when both are present", () => {
  expect(
    readPublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: url,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
    }),
  ).toEqual({ url, key: "sb_publishable_x" });
});
