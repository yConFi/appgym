import {
  isAuthRetryableFetchError,
  type AuthError,
  type Session,
  type SupabaseClient,
} from "@supabase/supabase-js";
import { SESSION_STORAGE_KEY } from "@/lib/supabase/client";
import { sessionStore } from "@/lib/supabase/storage";
import { resolveAccess } from "./access";

const LAST_USER_STORAGE_KEY = "magnesia.last-user";
const OFFLINE_AFTER_MS = 3000;

export type AccessState =
  | { access: "signed-in" | "offline"; user: { id: string; offline: boolean } }
  | { access: "signed-out" };

/**
 * Reports who may use the app, now and on every change, until the returned
 * function is called.
 */
export function watchAccess(
  supabase: SupabaseClient,
  onChange: (state: AccessState) => void,
): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;

  function report(session: Session | null, networkError = false) {
    if (stopped) return;
    clearTimeout(timer);
    const lastUserId = sessionStore.getItem(LAST_USER_STORAGE_KEY);
    const access = resolveAccess({ hasSession: session !== null, networkError, lastUserId });
    const id = session?.user.id ?? lastUserId;
    if (access === "signed-out" || !id) {
      sessionStore.removeItem(LAST_USER_STORAGE_KEY);
      onChange({ access: "signed-out" });
      return;
    }
    sessionStore.setItem(LAST_USER_STORAGE_KEY, id);
    onChange({ access, user: { id, offline: access === "offline" } });
  }

  const { data } = supabase.auth.onAuthStateChange((event, session) => {
    // INITIAL_SESSION is also null after a network failure. getSession() below
    // tells the two apart.
    if (session || event === "SIGNED_OUT") report(session);
  });

  // signOut() below empties the storage without an auth-js event.
  function onStorage(event: StorageEvent) {
    if (event.key === SESSION_STORAGE_KEY && event.newValue === null) report(null);
  }
  window.addEventListener("storage", onStorage);

  if (sessionStore.getItem(SESSION_STORAGE_KEY) === null) {
    report(null);
  } else {
    // auth-js retries an expired token for up to 30 seconds before answering.
    if (sessionStore.getItem(LAST_USER_STORAGE_KEY)) {
      timer = setTimeout(report, OFFLINE_AFTER_MS, null, true);
    }
    supabase.auth.getSession().then(
      ({ data, error }) => report(data.session, isAuthRetryableFetchError(error)),
      () => report(null, true),
    );
  }

  return () => {
    stopped = true;
    clearTimeout(timer);
    window.removeEventListener("storage", onStorage);
    data.subscription.unsubscribe();
  };
}

/**
 * Resolves to null once signed in. watchAccess() has reported it by then, or the
 * app is being loaded again.
 *
 * After signOut() this client can still be busy with the refresh of the old
 * session, and until that ends auth-js announces no sign-in. The new session is
 * already stored, so a fresh page picks it up at once. A session that only lives
 * in memory is always announced: a page that cannot store has no old session.
 */
export async function signIn(
  supabase: SupabaseClient,
  email: string,
  password: string,
): Promise<AuthError | null> {
  let announced = false;
  const { data } = supabase.auth.onAuthStateChange((event) => {
    if (event === "SIGNED_IN") announced = true;
  });
  try {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (!error && !announced) window.location.replace("/");
    return error;
  } finally {
    data.subscription.unsubscribe();
  }
}

function storedAccessToken(): string | null {
  try {
    return JSON.parse(sessionStore.getItem(SESSION_STORAGE_KEY) ?? "null")?.access_token ?? null;
  } catch {
    return null;
  }
}

/**
 * Forgets the session on this device at once and asks the server to revoke it.
 *
 * supabase.auth.signOut() is not used because it first waits for any refresh in
 * progress: offline that takes up to 30 seconds, and it would then delete the
 * session of whoever signed in meanwhile. auth-js reads the session from storage
 * every time and drops a refresh whose session is gone, so this is enough.
 */
export function signOut(supabase: SupabaseClient): void {
  const accessToken = storedAccessToken();
  sessionStore.removeItem(SESSION_STORAGE_KEY);
  sessionStore.removeItem(LAST_USER_STORAGE_KEY);
  if (accessToken) {
    // Best effort: offline, the server keeps the session but this device lost it.
    supabase.auth.admin.signOut(accessToken, "local").catch(() => {});
  }
}
