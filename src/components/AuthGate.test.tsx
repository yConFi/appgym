import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({ useRouter: () => ({}) }));
vi.spyOn(console, "error").mockImplementation(() => {});

const NOTICE = "Falta la configuración de la app.";

/** The server HTML of the login page and of the private area, for these variables. */
async function render(url: string, key: string) {
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", url);
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", key);
  const { default: LoginPage } = await import("@/app/login/page");
  const { default: PrivateLayout } = await import("@/app/(app)/layout");
  const Private = PrivateLayout as (props: { children: ReactNode }) => ReactNode;
  return {
    login: renderToStaticMarkup(<LoginPage />),
    privateArea: renderToStaticMarkup(<Private>private content</Private>),
  };
}

beforeEach(() => vi.resetModules());
afterEach(() => vi.unstubAllEnvs());

describe("server HTML", () => {
  it.each([
    ["missing variables", "", ""],
    ["a secret key", "http://127.0.0.1:1", "sb_secret_do_not_print"],
    ["a malformed URL", "project.supabase.co", "sb_publishable_x"],
  ])("shows a readable notice on every page with %s", async (_case, url, key) => {
    const { login, privateArea } = await render(url, key);
    for (const html of [login, privateArea]) {
      expect(html).toContain(NOTICE);
      expect(html).not.toContain("do_not_print");
      expect(html).not.toContain("private content");
      expect(html).not.toContain("<form");
    }
  });

  it("contains neither the private content nor the form before the check", async () => {
    const { login, privateArea } = await render("http://127.0.0.1:1", "sb_publishable_x");
    for (const html of [login, privateArea]) {
      expect(html).toContain("Cargando");
      expect(html).not.toContain(NOTICE);
      expect(html).not.toContain("private content");
      expect(html).not.toContain("<form");
    }
  });
});
