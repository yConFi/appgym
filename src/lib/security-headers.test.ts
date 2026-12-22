import { afterEach, expect, test, vi } from "vitest";

import { securityHeaders } from "./security-headers";

afterEach(() => vi.unstubAllEnvs());

const header = (key: string, url: string | null = null, isDev = false) =>
  securityHeaders(url, isDev).find((entry) => entry.key === key)?.value;

/** The policy as { directive: sources }. */
function policy(url: string | null = null, isDev = false) {
  const value = header("Content-Security-Policy", url, isDev) ?? "";
  return Object.fromEntries(
    value
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .map(([name, ...sources]) => [name, sources.join(" ")]),
  );
}

test("the production policy is exactly this one", () => {
  expect(policy("https://x.supabase.co")).toEqual({
    "default-src": "'self'",
    "script-src": "'self' 'unsafe-inline'",
    "connect-src": "'self' https://x.supabase.co",
    "frame-ancestors": "'none'",
    "object-src": "'none'",
    "base-uri": "'self'",
    "form-action": "'self'",
  });
});

test("connect-src holds the normalised origin of the Supabase URL", () => {
  expect(policy("http://127.0.0.1:54321/")["connect-src"]).toBe("'self' http://127.0.0.1:54321");
  expect(policy("https://X.supabase.co")["connect-src"]).toBe("'self' https://x.supabase.co");
  expect(policy("http://[::1]:54321")["connect-src"]).toBe("'self' http://[::1]:54321");
});

test("connect-src is only 'self' without a Supabase URL", () => {
  expect(policy(null)["connect-src"]).toBe("'self'");
});

// The URL parser accepts ";" and "," in a host name, and both separate policy parts.
test.each([
  "not a url",
  "https://x.supabase.co;sandbox",
  "https://x.supabase.co,sandbox",
  "https://x.supabase.co; script-src *",
  "https://*",
  "data:text/plain,x",
  "ws://x.supabase.co",
  // Not a bare origin: the same rule as at build time.
  "http://127.0.0.1:54321/rest/v1?x=1#y",
  "https://user:pass@x.supabase.co/",
])("an unusable URL adds nothing to the policy: %s", (url) => {
  expect(policy(url)).toEqual(policy(null));
  expect(policy(url)["connect-src"]).toBe("'self'");
});

test("'unsafe-eval' is allowed in development only", () => {
  expect(policy(null, true)["script-src"]).toBe("'self' 'unsafe-inline' 'unsafe-eval'");
  expect(header("Content-Security-Policy", null, false)).not.toContain("unsafe-eval");
});

test("inline styles are allowed in development only", () => {
  expect(policy(null, true)["style-src"]).toBe("'self' 'unsafe-inline'");
  expect(policy(null, false)["style-src"]).toBeUndefined();
});

test("sends nosniff and a referrer policy", () => {
  expect(header("X-Content-Type-Options")).toBe("nosniff");
  expect(header("Referrer-Policy")).toBe("strict-origin-when-cross-origin");
});

// next.config.ts, without the cost of a second build. Next runs it before building.
async function loadConfig(key: string, url = "https://x.supabase.co") {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
  vi.resetModules();
  return (await import("../../next.config")).default;
}

test("the config refuses a secret key without repeating it", async () => {
  const failure = loadConfig("sb_secret_not_a_real_key");
  await expect(failure).rejects.toThrow(/secret key/);
  await expect(failure).rejects.not.toThrow(/not_a_real_key/);
});

test("the config refuses a malformed URL without repeating it", async () => {
  const failure = loadConfig("sb_publishable_x", "https://typo.example,");
  await expect(failure).rejects.toThrow(/NEXT_PUBLIC_SUPABASE_URL must be/);
  await expect(failure).rejects.not.toThrow(/typo/);
});

test("the config sends the headers on every path", async () => {
  const config = await loadConfig("sb_publishable_x");
  expect(await config.headers?.()).toEqual([
    { source: "/:path*", headers: securityHeaders("https://x.supabase.co", false) },
  ]);
});
