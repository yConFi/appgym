import { expect, test } from "vitest";

import { readPublicEnv } from "./env";

const url = "https://x.supabase.co";

test("returns null when a value is missing or blank", () => {
  expect(readPublicEnv({ NEXT_PUBLIC_SUPABASE_URL: url })).toBeNull();
  expect(
    readPublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: " ",
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: "sb_publishable_x",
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

const read = (value: string | undefined, key = "sb_publishable_x") =>
  readPublicEnv({
    NEXT_PUBLIC_SUPABASE_URL: value,
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: key,
  });

test.each([
  ["https://x.supabase.co/", "https://x.supabase.co"],
  ["  https://x.supabase.co \n", "https://x.supabase.co"],
  ["HTTPS://X.Supabase.co", "https://x.supabase.co"],
  ["https://x.supabase.co:443", "https://x.supabase.co"],
  ["http://127.0.0.1:54321", "http://127.0.0.1:54321"],
  ["http://localhost:54321/", "http://localhost:54321"],
])("normalises %j to its origin", (value, origin) => {
  expect(read(value)?.url).toBe(origin);
});

// "typo" marks the value, to show whether a message repeats it.
test.each([
  "https://typo.example,",
  "https://typo.example;",
  "https://typo.example/rest/v1/",
  "https://typo.example//",
  "https://typo.example?",
  "https://typo.example#",
  "https://user:pass@typo.example",
  "https://typo.example; script-src *",
  "https://typo .example",
  "https://typo.example:99999",
  "typo.example",
  "typo.example:54321",
  "//typo.example",
  "https:typo.example",
  "https:\\\\typo.example",
  "ws://typo.example",
  '"https://typo.example"',
  "https://typo_x.example",
  "https://[::1]:54321",
  "http://[::1]:54321",
  // Without TLS the password would travel in clear; only this machine may.
  "http://typo.example",
  "http://localhost.typo.example",
  "http://192.168.1.10:54321",
])("rejects the URL %j, naming the variable and not the value", (value) => {
  expect(() => read(value)).toThrow(/NEXT_PUBLIC_SUPABASE_URL must be/);
  expect(() => read(value)).not.toThrow(/typo/);
});

test("rejects a malformed URL even while the key is missing", () => {
  expect(() => read("https://typo.example,", "")).toThrow(/NEXT_PUBLIC_SUPABASE_URL must be/);
});

test.each([undefined, "", "https://typo.example,"])(
  "rejects a secret key when the URL is %j",
  (value) => {
    expect(() => read(value, "sb_secret_x")).toThrow(/secret key/);
  },
);

/** Shaped like a legacy Supabase key. Built here so that no token is committed. */
function fakeJwt(role: string) {
  const part = (data: object) => Buffer.from(JSON.stringify(data)).toString("base64url");
  return [part({ alg: "HS256", typ: "JWT" }), part({ role }), "fake-signature"].join(".");
}

// Anything but a publishable key would end up readable in the browser bundle.
test.each([
  ["a service_role JWT", fakeJwt("service_role")],
  ["an anon JWT", fakeJwt("anon")],
  ["a quoted secret key", '"sb_secret_typo"'],
  ["an upper-case secret key", "SB_SECRET_typo"],
  ["a quoted publishable key", '"sb_publishable_typo"'],
  ["a publishable key with other characters", "sb_publishable_typo typo"],
  ["any other text", "typo"],
])("rejects %s as the key, naming the variable and not the value", (_, key) => {
  for (const value of [url, undefined, "https://typo.example,"]) {
    const failure = () => read(value, key);
    expect(failure).toThrow(/NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be.*secret key/);
    expect(failure).not.toThrow(key);
  }
});

test("a blank key counts as missing", () => {
  expect(read(url, "  ")).toBeNull();
});

test("says that only this machine may use http", () => {
  expect(() => read("http://typo.example")).toThrow(/http only for localhost and 127\.0\.0\.1/);
});
