import { createClient } from "@supabase/supabase-js";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { Database } from "@/lib/supabase/database.types";
import { createSupabaseSettingsRepository, SettingsError } from "./repository";

const userId = "00000000-0000-4000-8000-000000000001";

beforeEach(() => vi.useFakeTimers({ now: new Date("2030-01-07T10:00:00Z"), toFake: ["Date"] }));
afterEach(() => void vi.useRealTimers());

/** A repository whose requests are answered by `answer`. */
function setUp(answer: () => Response) {
  const requests: { method: string; url: URL; body: unknown }[] = [];
  const client = createClient<Database>("http://localhost:54321", "sb_publishable_test", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      fetch: async (input, init) => {
        requests.push({
          method: init?.method ?? "GET",
          url: new URL(String(input)),
          body: init?.body ? JSON.parse(String(init.body)) : undefined,
        });
        return answer();
      },
    },
  });
  return { repository: createSupabaseSettingsRepository(client), requests };
}

const json = (body: unknown, status = 200) => () => Response.json(body, { status });

it("loads the row of the user", async () => {
  const { repository, requests } = setUp(
    json([{ routine_start: "2030-01-07", run_start: null }]),
  );
  expect(await repository.load(userId)).toEqual({ routineStart: "2030-01-07", runStart: null });
  expect(requests).toHaveLength(1);
  expect(requests[0].url.searchParams.get("user_id")).toBe(`eq.${userId}`);
});

it("loads empty settings when there is no row yet, without inventing dates", async () => {
  const { repository } = setUp(json([]));
  expect(await repository.load(userId)).toEqual({ routineStart: null, runStart: null });
});

it("saves by upserting the row whose id is the user, with the time of the change", async () => {
  const { repository, requests } = setUp(() => new Response(null, { status: 201 }));
  await repository.save(userId, { routineStart: "2030-01-07", runStart: null });
  expect(requests).toHaveLength(1);
  expect(requests[0].method).toBe("POST");
  expect(requests[0].body).toEqual({
    id: userId,
    user_id: userId,
    routine_start: "2030-01-07",
    run_start: null,
    updated_at: "2030-01-07T10:00:00.000Z",
  });
});

it.each([
  ["that never gets an answer is a network failure", () => { throw new TypeError("Load failed"); }, true],
  ["rejected by the server is not a network failure", json({ message: "denied" }, 403), false],
])("a save %s", async (_name, answer, network) => {
  const { repository } = setUp(answer);
  const failure = await repository.save(userId, { routineStart: null, runStart: null }).catch((e) => e);
  expect(failure).toBeInstanceOf(SettingsError);
  expect(failure.network).toBe(network);
});

it("rejects a load that the server refuses, instead of answering empty", async () => {
  const { repository } = setUp(json({ message: "denied" }, 403));
  await expect(repository.load(userId)).rejects.toBeInstanceOf(SettingsError);
});
