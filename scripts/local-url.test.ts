import { expect, it } from "vitest";
import { isLocalUrl } from "./local-url.mjs";

it.each(["http://127.0.0.1:54321", "http://localhost:54321", "https://localhost/auth/v1"])(
  "accepts %s",
  (url) => expect(isLocalUrl(url)).toBe(true),
);

it.each([
  "https://project.supabase.co",
  "http://localhost.example.com",
  "http://127.0.0.1.example.com",
  "http://example.com/127.0.0.1",
  "http://example.com?host=localhost",
  "http://localhost@example.com",
  "http://127.0.0.1:54321@example.com",
  "http://0.0.0.0:54321",
  "file://localhost/etc",
  "localhost:54321",
  "",
  undefined,
])("rejects %s", (url) => expect(isLocalUrl(url)).toBe(false));
