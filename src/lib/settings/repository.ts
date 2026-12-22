import type { SupabaseClient } from "@supabase/supabase-js";
import type { Database } from "@/lib/supabase/database.types";

/** Dates as YYYY-MM-DD, null while not set. */
export type Settings = { routineStart: string | null; runStart: string | null };

export interface SettingsRepository {
  load(userId: string): Promise<Settings>;
  save(userId: string, settings: Settings): Promise<void>;
}

export class SettingsError extends Error {
  /** `network`: no answer came from the server. */
  constructor(readonly network: boolean) {
    super("The settings request failed.");
  }
}

// postgrest-js reports a request without an answer as status 0.
function check({ error, status }: { error: unknown; status: number }) {
  if (error) throw new SettingsError(status === 0);
}

export function createSupabaseSettingsRepository(
  client: SupabaseClient<Database>,
): SettingsRepository {
  return {
    async load(userId) {
      const response = await client
        .from("settings")
        .select("routine_start, run_start")
        .eq("user_id", userId)
        .maybeSingle();
      check(response);
      return {
        routineStart: response.data?.routine_start ?? null,
        runStart: response.data?.run_start ?? null,
      };
    },

    async save(userId, settings) {
      const response = await client.from("settings").upsert({
        id: userId,
        user_id: userId,
        routine_start: settings.routineStart,
        run_start: settings.runStart,
        updated_at: new Date().toISOString(), // there is no trigger for it
      });
      check(response);
    },
  };
}
