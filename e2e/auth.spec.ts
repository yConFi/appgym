import { test as base, expect, type Page } from "@playwright/test";
import { createClient, type Session } from "@supabase/supabase-js";

const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing; run npm run e2e`);
  return value;
};
const supabaseUrl = env("NEXT_PUBLIC_SUPABASE_URL");
const email = env("TEST_USER_EMAIL");
const password = env("TEST_USER_PASSWORD");

const SESSION = "magnesia.session";
const LAST_USER = "magnesia.last-user";
const THEME = "magnesia.theme";

const newClient = () =>
  createClient(supabaseUrl, env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

async function signIn(): Promise<Session> {
  const { data, error } = await newClient().auth.signInWithPassword({ email, password });
  if (error) throw error;
  return data.session;
}

/** `stored` is what the browser remembers from an earlier visit. */
const test = base.extend<
  { stored: "nothing" | "session" | "expired session" },
  { sharedSession: () => Promise<Session> }
>({
  // One real sign-in per worker, and only if a test needs it. Do not revoke it.
  sharedSession: [
    async ({}, provide) => {
      let session: Promise<Session> | undefined;
      await provide(() => (session ??= signIn()));
    },
    { scope: "worker" },
  ],
  stored: ["nothing", { option: true }],
  storageState: async ({ stored, sharedSession, baseURL }, provide) => {
    const localStorage = [{ name: THEME, value: "dark" }];
    if (stored !== "nothing") {
      const session = await sharedSession();
      const expires_at = stored === "session" ? session.expires_at : 1;
      localStorage.push(
        { name: SESSION, value: JSON.stringify({ ...session, expires_at }) },
        { name: LAST_USER, value: session.user.id },
      );
    }
    await provide({ cookies: [], origins: [{ origin: baseURL!, localStorage }] });
  },
});

const today = (page: Page) => page.getByRole("heading", { name: "Hoy" });
const enter = (page: Page) => page.getByRole("button", { name: "Entrar" });
const offline = (page: Page) => page.getByText("Sin conexión");
const alert = (page: Page) => page.locator("form").getByRole("alert");
const storedKeys = (page: Page) => page.evaluate(() => Object.keys(localStorage).sort());

async function fill(page: Page, secret = password) {
  await page.getByLabel("Correo").fill(email);
  await page.getByLabel("Contraseña").fill(secret);
}

/** Notes every form and heading that reaches the DOM, even for one frame. */
async function recordScreens(page: Page) {
  await page.addInitScript(() => {
    const seen = new Set<string>();
    Object.assign(window, { seen });
    new MutationObserver(() => {
      if (document.querySelector("form")) seen.add("form");
      for (const heading of document.querySelectorAll("h1")) seen.add(heading.textContent ?? "");
    }).observe(document, { childList: true, subtree: true });
  });
  return () => page.evaluate(() => [...(window as unknown as { seen: Set<string> }).seen]);
}

/** Answers sign-ins and refreshes in place of Supabase and counts them. */
async function answerTokenRequests(page: Page, status: number, body: object) {
  let count = 0;
  await page.route(`${supabaseUrl}/auth/v1/token**`, async (route) => {
    if (route.request().method() === "POST") count++;
    await new Promise((resolve) => setTimeout(resolve, 300));
    await route.fulfill({
      status,
      json: body,
      headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
    });
  });
  return () => count;
}

test("without a session, / leads to /login and shows nothing private", async ({ page }) => {
  const screens = await recordScreens(page);
  await page.goto("/");
  await expect(page).toHaveURL("/login");
  await expect(enter(page)).toBeVisible();
  expect(await screens()).toEqual(expect.arrayContaining(["form", "Magnesia"]));
  expect(await screens()).not.toContain("Hoy");
});

test("signs in with Enter and stays in after reloading", async ({ page }) => {
  await page.goto("/login");
  await fill(page);
  await page.getByLabel("Contraseña").press("Enter");
  await expect(today(page)).toBeVisible();
  await expect(page).toHaveURL("/");
  await page.reload();
  await expect(today(page)).toBeVisible();
  await expect(offline(page)).toBeHidden();
  expect(await storedKeys(page)).toEqual([LAST_USER, SESSION, THEME]);
  expect(await page.evaluate((key) => localStorage.getItem(key), LAST_USER)).toMatch(/^[\da-f-]{36}$/);
});

test("a wrong password shows the message and keeps what was typed", async ({ page }) => {
  await page.goto("/login");
  await fill(page, "not-the-password");
  await enter(page).click();
  await expect(alert(page)).toHaveText("El correo o la contraseña no son correctos.");
  await expect(page.getByLabel("Correo")).toHaveValue(email);
  await expect(page).toHaveURL("/login");
});

test("without network, the message is another one and nothing is cleared", async ({ page }) => {
  await page.route(`${supabaseUrl}/**`, (route) => route.abort());
  await page.goto("/login");
  await fill(page);
  await enter(page).click();
  await expect(alert(page)).toHaveText("No hay conexión. Comprueba la red y vuelve a probar.");
  await expect(page.getByLabel("Correo")).toHaveValue(email);
  await expect(page.getByLabel("Contraseña")).toHaveValue(password);
});

test("a double click on Entrar sends one request", async ({ page }) => {
  const count = await answerTokenRequests(page, 400, { error_code: "invalid_credentials", msg: "x" });
  await page.goto("/login");
  await fill(page);
  await enter(page).dblclick();
  await expect(alert(page)).toHaveText("El correo o la contraseña no son correctos.");
  expect(count()).toBe(1);

  // Two submits in the same task, before React can render a disabled button.
  await page.locator("form").evaluate((form: HTMLFormElement) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(alert(page)).toBeEmpty();
  await expect(alert(page)).not.toBeEmpty();
  expect(count()).toBe(2);
});

test("direct sign-up is rejected by the server", async () => {
  const { data, error } = await newClient().auth.signUp({
    email: "intruder@example.com",
    password: "a-long-enough-password",
  });
  expect(error?.code).toBe("signup_disabled");
  expect(data.user).toBeNull();
});

test("signing out leads to /login, clears the session and revokes it", async ({ page }) => {
  await page.goto("/login");
  await fill(page);
  await enter(page).click();
  await expect(today(page)).toBeVisible();
  const token = await page.evaluate(
    (key) => JSON.parse(localStorage.getItem(key)!).access_token as string,
    SESSION,
  );
  const revoked = page.waitForResponse((response) => response.url().includes("/auth/v1/logout"));
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(page).toHaveURL("/login");
  await expect(enter(page)).toBeVisible();
  expect(await storedKeys(page)).toEqual([THEME]);
  await revoked;
  expect((await newClient().auth.getUser(token)).error?.name).toBe("AuthSessionMissingError");
});

test("with localStorage blocked it still signs in and out", async ({ page, sharedSession }) => {
  const session = await sharedSession();
  await page.addInitScript(() => {
    Object.defineProperty(window, "localStorage", {
      get() {
        throw new DOMException("blocked", "SecurityError");
      },
    });
  });
  await answerTokenRequests(page, 200, session);
  await page.route(`${supabaseUrl}/auth/v1/logout**`, (route) => route.abort());
  await page.goto("/login");
  await fill(page);
  await enter(page).click();
  await expect(today(page)).toBeVisible();
  await page.getByRole("button", { name: "Cerrar sesión" }).click();
  await expect(enter(page)).toBeVisible();
  // Long enough for a gate that still sees the session to send the person back.
  await page.waitForTimeout(500);
  await expect(page).toHaveURL("/login");
  await expect(enter(page)).toBeVisible();
});

test.describe("with a stored session", () => {
  test.use({ stored: "session" });

  test("/login leads to / without showing the form", async ({ page }) => {
    const screens = await recordScreens(page);
    await page.goto("/login?next=https://example.com");
    await expect(today(page)).toBeVisible();
    await expect(page).toHaveURL("/");
    expect(await screens()).toEqual(["Hoy"]);
  });

  test("signing out works when the request fails", async ({ page }) => {
    await page.goto("/");
    await expect(today(page)).toBeVisible();
    await page.route(`${supabaseUrl}/**`, (route) => route.abort());
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(enter(page)).toBeVisible();
    await expect(page).toHaveURL("/login");
    expect(await storedKeys(page)).toEqual([THEME]);
  });

  test("signing out in one tab signs out the others", async ({ page, context }) => {
    await page.goto("/");
    await expect(today(page)).toBeVisible();
    const other = await context.newPage();
    await context.route(`${supabaseUrl}/**`, (route) => route.abort());
    await other.goto("/");
    await other.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(page).toHaveURL("/login");
  });
});

test.describe("with an expired session", () => {
  test.use({ stored: "expired session" });

  test("without network it opens as offline and recovers by itself", async ({ page }) => {
    await page.route(`${supabaseUrl}/**`, (route) => route.abort());
    await page.goto("/");
    await expect(today(page)).toBeVisible();
    await expect(offline(page)).toBeVisible();
    await expect(page).toHaveURL("/");
    await page.unroute(`${supabaseUrl}/**`);
    await expect(offline(page)).toBeHidden({ timeout: 30_000 });
    await expect(today(page)).toBeVisible();
  });

  test("signing out offline does not wait for the network", async ({ page }) => {
    await page.route(`${supabaseUrl}/**`, (route) => route.abort());
    await page.goto("/");
    await expect(offline(page)).toBeVisible();
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(enter(page)).toBeVisible();
    expect(await storedKeys(page)).toEqual([THEME]);
  });

  test("signing in again does not wait for the old refresh", async ({ page, sharedSession }) => {
    const session = { ...(await sharedSession()), refresh_token: "the-new-one" };
    await page.route(`${supabaseUrl}/**`, (route) => route.abort());
    await page.goto("/");
    await expect(offline(page)).toBeVisible();
    await page.getByRole("button", { name: "Cerrar sesión" }).click();
    await expect(enter(page)).toBeVisible();

    // The network is back for the sign-in, but the old refresh keeps failing,
    // which holds auth-js for about 25 seconds from the first load.
    await page.route(/grant_type=password/, (route) =>
      route.fulfill({
        json: session,
        headers: { "access-control-allow-origin": "*", "access-control-allow-headers": "*" },
      }),
    );
    await fill(page);
    await enter(page).click();
    await expect(today(page)).toBeVisible({ timeout: 5000 });
    await expect(page).toHaveURL("/");
    await expect(offline(page)).toBeHidden();
    const kept = await page.evaluate((key) => localStorage.getItem(key), SESSION);
    expect(JSON.parse(kept!).refresh_token).toBe("the-new-one");
  });

  test("a rejected session leads to /login", async ({ page }) => {
    const screens = await recordScreens(page);
    await answerTokenRequests(page, 400, { error_code: "refresh_token_not_found", msg: "x" });
    await page.goto("/");
    await expect(enter(page)).toBeVisible();
    await expect(page).toHaveURL("/login");
    expect(await storedKeys(page)).toEqual([THEME]);
    expect(await screens()).toEqual(expect.arrayContaining(["form", "Magnesia"]));
  expect(await screens()).not.toContain("Hoy");
  });
});
