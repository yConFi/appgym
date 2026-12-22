import { setMaxListeners } from "node:events";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

// These tests drive the real supabase-js client: only the network, the clock
// and the browser globals are fake.
const USER_ID = "11111111-1111-4111-8111-111111111111";
const SESSION = "magnesia.session";
const LAST_USER = "magnesia.last-user";

type Stored = { access_token: string; refresh_token: string; expires_at: number };

let items: Map<string, string>;
let network: ReturnType<typeof vi.fn<typeof fetch>>;
let loadPage: ReturnType<typeof vi.fn<(url: string) => void>>;

const session = (secondsLeft: number, refreshToken = "refresh-1") => ({
  access_token: `access-for-${refreshToken}`,
  refresh_token: refreshToken,
  token_type: "bearer",
  expires_in: 3600,
  expires_at: Math.floor(Date.now() / 1000) + secondsLeft,
  user: { id: USER_ID, email: "someone@example.com" },
});

const store = (secondsLeft: number, lastUser: string | null = USER_ID) => {
  items.set(SESSION, JSON.stringify(session(secondsLeft)));
  if (lastUser) items.set(LAST_USER, lastUser);
};
const stored = () => JSON.parse(items.get(SESSION) ?? "null") as Stored | null;

const offline = async () => {
  throw new TypeError("Failed to fetch");
};
const renewed = async () => Response.json(session(3600, "refresh-2"));
const rejected = async () =>
  Response.json({ error_code: "refresh_token_not_found", msg: "x" }, { status: 400 });
const requests = (path: string) =>
  network.mock.calls.filter(([url]) => String(url).includes(path));

async function start() {
  const { getSupabase } = await import("@/lib/supabase/client");
  const { signIn, signOut, watchAccess } = await import("./session");
  const supabase = getSupabase();
  if (!supabase) throw new Error("no client");
  const onChange = vi.fn();
  const stop = watchAccess(supabase, onChange);
  return {
    onChange,
    stop,
    /** Another gate on the same client, as after a change of page. */
    watch: () => {
      const onChange = vi.fn();
      watchAccess(supabase, onChange);
      return onChange;
    },
    signIn: () => signIn(supabase, "someone@example.com", "x"),
    signOut: () => signOut(supabase),
  };
}

const signedIn = { access: "signed-in", user: { id: USER_ID, offline: false } };
const offlineAccess = { access: "offline", user: { id: USER_ID, offline: true } };
const signedOut = { access: "signed-out" };

beforeEach(() => {
  vi.resetModules();
  vi.useFakeTimers();
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_URL", "http://127.0.0.1:1");
  vi.stubEnv("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "sb_publishable_x");
  items = new Map([["magnesia.theme", "dark"]]);
  network = vi.fn(offline);
  vi.stubGlobal("fetch", network);
  vi.stubGlobal("BroadcastChannel", undefined);
  vi.stubGlobal("document", { visibilityState: "visible" });
  loadPage = vi.fn();
  const window = Object.assign(new EventTarget(), {
    location: { href: "http://localhost/", replace: loadPage },
  });
  // supabase-js's realtime module keeps the first window it sees for every client.
  setMaxListeners(0, window);
  vi.stubGlobal("window", window);
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => items.get(key) ?? null,
    setItem: (key: string, value: string) => void items.set(key, value),
    removeItem: (key: string) => void items.delete(key),
  });
  // auth-js warns about every failed refresh.
  vi.spyOn(console, "warn").mockImplementation(() => {});
});

afterEach(() => {
  vi.clearAllTimers();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("watchAccess", () => {
  it("answers at once when nothing is stored", async () => {
    const { onChange } = await start();
    expect(onChange.mock.calls).toEqual([[signedOut]]);
    expect(network).not.toHaveBeenCalled();
  });

  it("accepts a valid stored session without network and remembers only the id", async () => {
    store(3600, null);
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(0);
    expect(onChange).toHaveBeenLastCalledWith(signedIn);
    expect(items.get(LAST_USER)).toBe(USER_ID);
  });

  it("opens offline after 3 seconds, not before, when the refresh gets no answer", async () => {
    store(-60);
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(2999);
    expect(onChange).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(onChange.mock.calls).toEqual([[offlineAccess]]);
    expect(stored()?.refresh_token).toBe("refresh-1");
  });

  it("opens offline too when the request hangs", async () => {
    store(-60);
    network.mockImplementation(() => new Promise(() => {}));
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(3000);
    expect(onChange.mock.calls).toEqual([[offlineAccess]]);
  });

  it("drops the offline state by itself once the session renews", async () => {
    store(-60);
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(4000);
    network.mockImplementation(renewed);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(onChange).toHaveBeenLastCalledWith(signedIn);
    expect(stored()?.refresh_token).toBe("refresh-2");
  });

  it("stays offline through a long outage and still recovers", async () => {
    store(-60);
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(300_000);
    expect(onChange).toHaveBeenLastCalledWith(offlineAccess);
    expect(onChange).not.toHaveBeenCalledWith(signedOut);
    network.mockImplementation(renewed);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(onChange).toHaveBeenLastCalledWith(signedIn);
  });

  it("treats a failing server like a missing connection", async () => {
    store(-60);
    network.mockImplementation(async () => new Response("", { status: 503 }));
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(onChange).toHaveBeenLastCalledWith(offlineAccess);
  });

  it("signs out when the server rejects the session", async () => {
    store(-60);
    network.mockImplementation(rejected);
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(0);
    expect(onChange).toHaveBeenLastCalledWith(signedOut);
    expect([...items.keys()]).toEqual(["magnesia.theme"]);
  });

  it("signs out when the server rejects the session after being offline", async () => {
    store(-60);
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(4000);
    expect(onChange).toHaveBeenLastCalledWith(offlineAccess);
    network.mockImplementation(rejected);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(onChange).toHaveBeenLastCalledWith(signedOut);
    expect(items.has(LAST_USER)).toBe(false);
  });

  it("does not open offline for an unknown user", async () => {
    store(-60, null);
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(onChange.mock.calls).toEqual([[signedOut]]);
  });

  it("follows a sign-out made in another tab", async () => {
    store(3600);
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(0);
    items.delete(SESSION);
    window.dispatchEvent(Object.assign(new Event("storage"), { key: SESSION, newValue: null }));
    expect(onChange).toHaveBeenLastCalledWith(signedOut);
  });

  it("reports nothing after being stopped", async () => {
    store(-60);
    const { onChange, stop } = await start();
    stop();
    network.mockImplementation(rejected);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(onChange).not.toHaveBeenCalled();
  });
});

describe("signOut", () => {
  it("clears this device, keeps other keys and revokes only this session", async () => {
    store(3600);
    network.mockImplementation(async () => new Response(null, { status: 204 }));
    const { signOut } = await start();
    await vi.advanceTimersByTimeAsync(0);
    signOut();
    expect([...items.keys()]).toEqual(["magnesia.theme"]);
    expect(requests("/logout").map(([url]) => String(url))).toEqual([
      "http://127.0.0.1:1/auth/v1/logout?scope=local",
    ]);
  });

  it("clears this device when the network request fails", async () => {
    store(3600);
    const { signOut } = await start();
    await vi.advanceTimersByTimeAsync(0);
    signOut();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(requests("/logout")).toHaveLength(1);
    expect([...items.keys()]).toEqual(["magnesia.theme"]);
  });

  it("does not wait for a refresh in progress, which cannot bring the session back", async () => {
    store(-60);
    const { signOut } = await start();
    await vi.advanceTimersByTimeAsync(4000);
    signOut();
    expect([...items.keys()]).toEqual(["magnesia.theme"]);
    network.mockImplementation(renewed);
    await vi.advanceTimersByTimeAsync(120_000);
    expect([...items.keys()]).toEqual(["magnesia.theme"]);
  });

});

describe("signIn", () => {
  it("lets the person in without loading the page again", async () => {
    const { onChange, signIn } = await start();
    network.mockImplementation(renewed);
    expect(await signIn()).toBeNull();
    expect(onChange).toHaveBeenLastCalledWith(signedIn);
    expect(items.get(LAST_USER)).toBe(USER_ID);
    expect(loadPage).not.toHaveBeenCalled();
  });

  it("returns the error of a failed attempt and stays on the page", async () => {
    const { signIn } = await start();
    expect((await signIn())?.status).toBe(0);
    expect(loadPage).not.toHaveBeenCalled();
  });

  it.each([
    ["gets no answer", offline],
    ["is rejected", rejected],
  ])("lets the person in at once while an old refresh is pending, which later %s", async (_case, answer) => {
    store(-60);
    const { signIn, signOut, stop, watch } = await start();
    await vi.advanceTimersByTimeAsync(4000);
    signOut();
    stop();
    const loginGate = watch();
    await vi.advanceTimersByTimeAsync(3000);
    network.mockImplementation(async (url) =>
      String(url).includes("grant_type=password") ? renewed() : answer(),
    );

    const submitted = Date.now();
    expect(await signIn()).toBeNull();
    expect(loadPage.mock.calls).toEqual([["/"]]);
    // The old client still knows nothing, so waiting for it would not do.
    expect(loginGate).not.toHaveBeenCalledWith(signedIn);

    // What the new page does.
    vi.resetModules();
    const { onChange } = await start();
    await vi.advanceTimersByTimeAsync(0);
    expect(onChange).toHaveBeenLastCalledWith(signedIn);
    expect(Date.now() - submitted).toBe(0);

    // The old refresh neither replaces nor removes the new session.
    await vi.advanceTimersByTimeAsync(120_000);
    expect(stored()?.refresh_token).toBe("refresh-2");
    expect(onChange).not.toHaveBeenCalledWith(signedOut);
  });
});

describe.each([
  ["cannot be accessed", { get: () => { throw new Error("SecurityError"); } }],
  ["cannot be written", { value: { getItem: () => null, setItem: () => { throw new Error("QuotaExceededError"); }, removeItem: () => {} } }],
])("when localStorage %s", (_case, descriptor) => {
  beforeEach(() => {
    Object.defineProperty(globalThis, "localStorage", { configurable: true, ...descriptor });
  });

  it("signs in, survives a change of page and signs out", async () => {
    network.mockImplementation(async (url) =>
      String(url).includes("/logout") ? new Response(null, { status: 204 }) : renewed(),
    );
    const { onChange, signIn, signOut, watch } = await start();
    await vi.advanceTimersByTimeAsync(0);
    expect(onChange).toHaveBeenLastCalledWith(signedOut);

    expect(await signIn()).toBeNull();
    // Loading the page again would lose a session that only lives in memory.
    expect(loadPage).not.toHaveBeenCalled();
    const privateGate = watch();
    await vi.advanceTimersByTimeAsync(0);
    expect(privateGate).toHaveBeenLastCalledWith(signedIn);

    signOut();
    const loginGate = watch();
    await vi.advanceTimersByTimeAsync(120_000);
    expect(loginGate.mock.calls).toEqual([[signedOut]]);
    expect(requests("/logout")).toHaveLength(1);
  });
});
