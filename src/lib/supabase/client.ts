import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { readPublicEnv } from "@/lib/env";
import type { Database } from "./database.types";
import { sessionStore } from "./storage";

export const SESSION_STORAGE_KEY = "magnesia.session";

function readConfig() {
  try {
    // Next only inlines literal process.env references in the browser bundle.
    const config = readPublicEnv({
      NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
      NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    });
    if (config && !(/^https?:\/\//i.test(config.url) && URL.canParse(config.url))) {
      throw new Error("NEXT_PUBLIC_SUPABASE_URL is not a valid URL.");
    }
    return config;
  } catch (error) {
    // Without a client the app shows a notice instead of a blank page. These
    // messages never contain the values.
    console.error(error instanceof Error ? error.message : "Invalid configuration.");
    return null;
  }
}

const config = readConfig();
let client: SupabaseClient<Database> | null = null;

export const isConfigured = config !== null;

/** The only Supabase client of the app, or null without configuration. Browser only. */
export function getSupabase(): SupabaseClient<Database> | null {
  if (!config) return null;
  client ??= createClient<Database>(config.url, config.key, {
    auth: {
      storageKey: SESSION_STORAGE_KEY,
      storage: sessionStore,
      // Only passwords are used, so a link must not be able to plant a session.
      detectSessionInUrl: false,
    },
  });
  return client;
}
