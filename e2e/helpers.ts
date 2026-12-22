import { createClient, type Session } from "@supabase/supabase-js";

export const env = (name: string) => {
  const value = process.env[name];
  if (!value) throw new Error(`${name} is missing; run npm run e2e`);
  return value;
};

export const supabaseUrl = env("NEXT_PUBLIC_SUPABASE_URL");

export const SESSION = "magnesia.session";
export const LAST_USER = "magnesia.last-user";
export const THEME = "magnesia.theme";

export const newClient = () =>
  createClient(supabaseUrl, env("NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

/** A real sign-in; the local server allows 30 every 5 minutes. */
export async function signIn(user: "TEST_USER" | "TEST_OTHER_USER" = "TEST_USER"): Promise<Session> {
  const { data, error } = await newClient().auth.signInWithPassword({
    email: env(`${user}_EMAIL`),
    password: env(`${user}_PASSWORD`),
  });
  if (error) throw error;
  return data.session;
}

/** What a browser that is already signed in keeps in localStorage. */
export const sessionItems = (session: Session, expires_at = session.expires_at) => [
  { name: SESSION, value: JSON.stringify({ ...session, expires_at }) },
  { name: LAST_USER, value: session.user.id },
];
