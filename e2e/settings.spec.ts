import { test as base, expect, type Page, type Route } from "@playwright/test";
import { env, sessionItems, signIn, supabaseUrl, THEME } from "./helpers";

const NETWORK_MESSAGE = "No se ha guardado. Comprueba la conexión.";
const SERVER_MESSAGE = "No se ha guardado. Ha habido un error. Vuelve a probar.";
const LOAD_MESSAGE = "No se han podido cargar los ajustes.";

/** A browser signed in as `user`, in a context of its own. */
async function signedInState(baseURL: string, user?: "TEST_OTHER_USER") {
  const items = sessionItems(await signIn(user));
  return { cookies: [], origins: [{ origin: baseURL, localStorage: items }] };
}

type State = Awaited<ReturnType<typeof signedInState>>;

const test = base.extend<object, { ownerState: State }>({
  // One sign-in per worker. No test here signs out.
  ownerState: [
    async ({}, provide, workerInfo) => {
      await provide(await signedInState(workerInfo.project.use.baseURL!));
    },
    { scope: "worker" },
  ],
  storageState: async ({ ownerState }, provide) => {
    await provide(ownerState);
  },
});

const routine = (page: Page) => page.getByLabel("Inicio de rutina");
const run = (page: Page) => page.getByLabel("Inicio de carrera");
const save = (page: Page) => page.getByRole("button", { name: "Guardar" });
const result = (page: Page) => page.locator("form").getByRole("status");

const settingsRequests = `${supabaseUrl}/rest/v1/settings**`;
const cors = { "access-control-allow-origin": "*", "access-control-allow-headers": "*" };

const answer = (route: Route, status: number, json: object) =>
  route.fulfill({ status, json, headers: cors });

/**
 * Answers in place of the database, so that nothing is written, and records what
 * was sent to be saved. A save is answered once `hold` resolves, if given.
 */
async function fakeDatabase(page: Page, saveStatus = 201, hold?: Promise<void>) {
  const saved: unknown[] = [];
  await page.route(settingsRequests, async (route) => {
    if (route.request().method() !== "POST") {
      return answer(route, 200, [{ routine_start: "2030-03-04", run_start: "2030-04-01" }]);
    }
    saved.push(route.request().postDataJSON());
    await (hold ?? new Promise((resolve) => setTimeout(resolve, 300)));
    await answer(route, saveStatus, {});
  });
  return saved;
}

/** A date that changes with every run, the same for both projects. */
function dateOfThisRun(offset: number) {
  const day = (Number(env("E2E_RUN_ID")) % 300) + offset;
  return new Date(Date.UTC(2031, 0, day)).toISOString().slice(0, 10);
}

test("saved dates reach the owner's other sessions and nobody else", async ({
  page,
  browser,
  baseURL,
}) => {
  const [routineDate, runDate] = [dateOfThisRun(1), dateOfThisRun(8)];
  await page.goto("/ajustes");
  await routine(page).fill(routineDate);
  await run(page).fill(runDate);
  await save(page).click();
  await expect(result(page)).toHaveText("Guardado.");

  const elsewhere = await browser.newContext({ storageState: await signedInState(baseURL!) });
  const second = await elsewhere.newPage();
  await second.goto("/ajustes");
  await expect(routine(second)).toHaveValue(routineDate);
  await expect(run(second)).toHaveValue(runDate);
  await elsewhere.close();

  const stranger = await browser.newContext({
    storageState: await signedInState(baseURL!, "TEST_OTHER_USER"),
  });
  const third = await stranger.newPage();
  await third.goto("/ajustes");
  await expect(save(third)).toBeVisible();
  await expect(routine(third)).not.toHaveValue(routineDate);
  await expect(run(third)).not.toHaveValue(runDate);
  await stranger.close();
});

test("an emptied date is saved as null and the other one is kept", async ({ page }) => {
  const saved = await fakeDatabase(page);
  await page.goto("/ajustes");
  await expect(routine(page)).toHaveValue("2030-03-04");
  // WebKit on Linux and macOS keeps a date emptied by script marked invalid, which
  // blocks the form submit, until it is set again: https://bugs.webkit.org/show_bug.cgi?id=269641
  await routine(page).fill("");
  await routine(page).fill("");
  await save(page).click();
  await expect(result(page)).toHaveText("Guardado.");
  expect(saved).toEqual([expect.objectContaining({ routine_start: null, run_start: "2030-04-01" })]);
});

test("a double click on Guardar sends one request", async ({ page }) => {
  const saved = await fakeDatabase(page);
  await page.goto("/ajustes");
  await save(page).dblclick();
  await expect(result(page)).toHaveText("Guardado.");
  expect(saved).toHaveLength(1);

  // Two submits in the same task, before React can render a disabled button.
  await page.locator("form").evaluate((form: HTMLFormElement) => {
    form.requestSubmit();
    form.requestSubmit();
  });
  await expect(result(page)).toBeEmpty();
  await expect(result(page)).toHaveText("Guardado.");
  expect(saved).toHaveLength(2);
});

test("a date edited while saving is not confirmed until it is saved too", async ({ page }) => {
  let release = () => {};
  const saved = await fakeDatabase(page, 201, new Promise<void>((resolve) => (release = resolve)));
  await page.goto("/ajustes");
  await routine(page).fill("2030-05-06");
  await save(page).click();
  await expect.poll(() => saved.length).toBe(1);
  await routine(page).fill("2030-05-13");
  release();
  await expect(result(page)).toHaveText("Hay cambios sin guardar.");
  await expect(routine(page)).toHaveValue("2030-05-13");

  await save(page).click();
  await expect(result(page)).toHaveText("Guardado.");
  expect(saved).toHaveLength(2);
  expect(saved[1]).toMatchObject({ routine_start: "2030-05-13" });
});

test("a failed save says so even if a date was edited meanwhile", async ({ page }) => {
  let release = () => {};
  const saved = await fakeDatabase(page, 500, new Promise<void>((resolve) => (release = resolve)));
  await page.goto("/ajustes");
  await save(page).click();
  await expect.poll(() => saved.length).toBe(1);
  await routine(page).fill("2030-05-13");
  release();
  await expect(result(page)).toHaveText(SERVER_MESSAGE);
  await expect(routine(page)).toHaveValue("2030-05-13");
});

test("without network it says so, keeps what was typed and can try again", async ({ page }) => {
  await fakeDatabase(page);
  await page.goto("/ajustes");
  await routine(page).fill("2030-05-06");
  await page.route(settingsRequests, (route) => route.abort());
  await save(page).click();
  await expect(result(page)).toHaveText(NETWORK_MESSAGE);
  await expect(routine(page)).toHaveValue("2030-05-06");
  await expect(run(page)).toHaveValue("2030-04-01");

  // An edit is not covered by the last answer.
  await run(page).fill("2030-06-03");
  await expect(result(page)).toBeEmpty();

  await page.unroute(settingsRequests);
  const saved = await fakeDatabase(page);
  await save(page).click();
  await expect(result(page)).toHaveText("Guardado.");
  expect(saved).toEqual([
    expect.objectContaining({ routine_start: "2030-05-06", run_start: "2030-06-03" }),
  ]);
});

test("a failure of the server is not blamed on the connection", async ({ page }) => {
  await fakeDatabase(page, 500);
  await page.goto("/ajustes");
  await routine(page).fill("2030-05-06");
  await save(page).click();
  await expect(result(page)).toHaveText(SERVER_MESSAGE);
  await expect(routine(page)).toHaveValue("2030-05-06");
});

test("no form until the dates have loaded, and a retry after a failure", async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(settingsRequests, async (route) => {
    await held;
    await answer(route, 500, { message: "x" });
  });
  await page.goto("/ajustes");
  await expect(page.getByText("Cargando ajustes…")).toBeVisible();
  await expect(save(page)).toBeHidden();
  release();
  await expect(page.getByRole("alert").filter({ hasText: LOAD_MESSAGE })).toBeVisible();
  await expect(save(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "Cerrar sesión" })).toBeVisible();

  await page.unroute(settingsRequests);
  await fakeDatabase(page);
  await page.getByRole("button", { name: "Reintentar" }).click();
  await expect(routine(page)).toHaveValue("2030-03-04");
  await expect(run(page)).toHaveValue("2030-04-01");
});

test("the chosen theme is applied and survives a reload", async ({ page }) => {
  await fakeDatabase(page);
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/ajustes");
  const background = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  await expect(page.getByRole("radio", { name: "Sistema" })).toBeChecked();
  const light = await background();

  await page.getByText("Oscuro", { exact: true }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  expect(await background()).not.toBe(light);

  await page.reload();
  await expect(page.getByRole("radio", { name: "Oscuro" })).toBeChecked();
  expect(await background()).not.toBe(light);
  expect(await page.evaluate((key) => localStorage.getItem(key), THEME)).toBe("dark");
});

test("the navigation marks the current page and covers nothing", async ({ page }) => {
  await fakeDatabase(page);
  await page.goto("/");
  const nav = page.getByRole("navigation");
  const link = (name: string) => nav.getByRole("link", { name });
  await expect(nav.getByRole("link")).toHaveText(["Hoy", "Ajustes"]);
  await expect(link("Hoy")).toHaveAttribute("aria-current", "page");
  await expect(link("Ajustes")).not.toHaveAttribute("aria-current");
  await expect(page.getByRole("button", { name: "Cerrar sesión" })).toBeHidden();

  await link("Ajustes").click();
  await expect(page).toHaveURL("/ajustes");
  await expect(link("Ajustes")).toHaveAttribute("aria-current", "page");
  await expect(link("Hoy")).not.toHaveAttribute("aria-current");

  // A window so low that the page has to scroll.
  await page.setViewportSize({ width: 440, height: 500 });
  await expect(save(page)).toBeVisible();
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const signOut = (await page.getByRole("button", { name: "Cerrar sesión" }).boundingBox())!;
  const bar = (await nav.boundingBox())!;
  expect(signOut.y + signOut.height).toBeLessThanOrEqual(bar.y);
  expect((await link("Hoy").boundingBox())!.height).toBeGreaterThanOrEqual(52);
});
