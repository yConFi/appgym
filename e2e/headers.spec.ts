import { expect, test as base, type Page } from "@playwright/test";
import { env, supabaseUrl } from "./helpers";

/** Every CSP violation of the page, from the browser's event and from its console. */
const test = base.extend<{ violations: string[] }>({
  violations: async ({ page }, provide) => {
    const violations: string[] = [];
    await page.exposeFunction("reportViolation", (violation: string) => violations.push(violation));
    await page.addInitScript(() => {
      document.addEventListener("securitypolicyviolation", (event) => {
        const { reportViolation } = window as unknown as { reportViolation(text: string): void };
        reportViolation(`event: ${event.effectiveDirective} blocked ${event.blockedURI}`);
      });
    });
    page.on("console", (message) => {
      if (/content.security.policy/i.test(message.text())) {
        violations.push(`console: ${message.text()}`);
      }
    });
    await provide(violations);
  },
});

const heading = (page: Page, name: string) => page.getByRole("heading", { name });

test("every kind of response carries the headers", async ({ page, request }) => {
  await page.goto("/login");
  const script = await page.locator("script[src^='/_next/']").first().getAttribute("src");
  const paths = ["/", "/login", "/ajustes", "/manifest.webmanifest", "/icons/icon-192.png"];

  for (const path of [...paths, script!]) {
    const response = await request.get(path);
    expect(response.status(), path).toBe(200);
    const headers = response.headers();
    expect(headers["content-security-policy"], path).toContain(
      `connect-src 'self' ${new URL(supabaseUrl).origin};`,
    );
    expect(headers["content-security-policy"], path).not.toContain("unsafe-eval");
    expect(headers["x-content-type-options"], path).toBe("nosniff");
    expect(headers["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    expect(headers["x-powered-by"], path).toBeUndefined();
  }
});

// Without this, a detector that sees nothing would make the next test pass.
test("a blocked request is noticed by both detectors", async ({ page, violations }) => {
  await page.goto("/login");
  await page.evaluate(() => fetch("https://blocked.invalid/").catch(() => {}));
  await expect.poll(() => violations).toContainEqual(expect.stringMatching(/^event: connect-src/));
  await expect.poll(() => violations).toContainEqual(expect.stringMatching(/^console: /));
});

test("login, Hoy and Ajustes work without breaking the policy", async ({ page, violations }) => {
  // The other user: the settings tests read the first one's dates meanwhile.
  await page.goto("/login");
  await page.getByLabel("Correo").fill(env("TEST_OTHER_USER_EMAIL"));
  await page.getByLabel("Contraseña").fill(env("TEST_OTHER_USER_PASSWORD"));
  await page.getByRole("button", { name: "Entrar" }).click();
  await expect(heading(page, "Hoy")).toBeVisible();

  await page.getByRole("link", { name: "Ajustes" }).click();
  // A real save, the same in both projects.
  await page.getByLabel("Inicio de rutina").fill("2029-01-01");
  await page.getByRole("button", { name: "Guardar" }).click();
  await expect(page.locator("form").getByRole("status")).toHaveText("Guardado.");
  await page.getByText("Oscuro", { exact: true }).click();

  // Full loads, so the theme script and each page's own scripts run again.
  await page.reload();
  await expect(page.getByLabel("Inicio de rutina")).toHaveValue("2029-01-01");
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await page.goto("/");
  await expect(heading(page, "Hoy")).toBeVisible();

  expect(violations).toEqual([]);
});

test("an unknown address shows the Spanish page with a way back", async ({ page, violations }) => {
  const response = await page.goto("/no-existe");
  expect(response!.status()).toBe(404);
  expect(response!.headers()["content-security-policy"]).toBeDefined();
  expect(response!.headers()["x-powered-by"]).toBeUndefined();
  await expect(page.locator("html")).toHaveAttribute("lang", "es");
  await expect(page).toHaveTitle("Página no encontrada");
  await expect(heading(page, "Esta página no existe")).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Principal" })).toHaveCount(0);

  await page.getByRole("link", { name: "Volver al inicio" }).click();
  await expect(page).toHaveURL("/login");

  expect(violations).toEqual([]);
});
