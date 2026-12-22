import { expect, test } from "vitest";
import { resolveAccess } from "./access";

test("a session means signed in", () => {
  expect(resolveAccess({ hasSession: true, networkError: false, lastUserId: "a" })).toBe("signed-in");
});

test("without network, only a known user gets in, as offline", () => {
  expect(resolveAccess({ hasSession: false, networkError: true, lastUserId: "a" })).toBe("offline");
  expect(resolveAccess({ hasSession: false, networkError: true, lastUserId: null })).toBe("signed-out");
});

test("with network, a known user without a session is signed out", () => {
  expect(resolveAccess({ hasSession: false, networkError: false, lastUserId: "a" })).toBe("signed-out");
});
