import { createClient } from "@supabase/supabase-js";
import { describe, expect, it } from "vitest";
import { loginErrorMessage } from "./errors";

const WRONG = "El correo o la contraseña no son correctos.";
const NO_CONNECTION = "No hay conexión. Comprueba la red y vuelve a probar.";
const UNKNOWN = "No se ha podido entrar. Vuelve a probar en un momento.";

/** The error supabase-js itself returns when `fetch` behaves like this. */
async function signInError(fetch: typeof globalThis.fetch) {
  const client = createClient("http://127.0.0.1:1", "sb_publishable_x", {
    auth: { persistSession: false, autoRefreshToken: false },
    global: { fetch },
  });
  const { error } = await client.auth.signInWithPassword({
    email: "someone@example.com",
    password: "x",
  });
  if (!error) throw new Error("expected an error");
  return error;
}

const respond = (status: number, body: unknown) => async () => Response.json(body, { status });

describe("loginErrorMessage", () => {
  it("maps statuses to Spanish messages", () => {
    expect(loginErrorMessage({ status: 400, code: "invalid_credentials" })).toBe(WRONG);
    expect(loginErrorMessage({ status: 429 })).toBe(
      "Demasiados intentos. Espera unos minutos y vuelve a probar.",
    );
    expect(loginErrorMessage({ status: 0 })).toBe(NO_CONNECTION);
    expect(loginErrorMessage({ status: 500 })).toBe(UNKNOWN);
    expect(loginErrorMessage({})).toBe(UNKNOWN);
  });

  it("does not reveal that an account exists through other rejections", () => {
    expect(loginErrorMessage({ status: 400, code: "email_not_confirmed" })).toBe(WRONG);
    expect(loginErrorMessage({ status: 400, code: "user_banned" })).toBe(WRONG);
  });

  it("recognises what supabase-js returns when the request never gets through", async () => {
    const error = await signInError(async () => {
      throw new TypeError("Failed to fetch");
    });
    expect(error.name).toBe("AuthRetryableFetchError");
    expect(loginErrorMessage(error)).toBe(NO_CONNECTION);
  });

  it("recognises what supabase-js returns for server answers", async () => {
    const rejected = await signInError(respond(400, { error_code: "invalid_credentials", msg: "x" }));
    expect(loginErrorMessage(rejected)).toBe(WRONG);
    expect(loginErrorMessage(await signInError(respond(503, { msg: "x" })))).toBe(UNKNOWN);
  });
});
