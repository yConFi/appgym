"use client";

import { useRef, useState, type SubmitEvent } from "react";
import { loginErrorMessage } from "@/lib/auth/errors";
import { getSupabase } from "@/lib/supabase/client";

const fieldStyle =
  "min-h-15 w-full rounded-2xl border-2 border-text/60 bg-bg px-4 text-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-text";

/** GuestGate changes the page once signed in. */
export function LoginForm() {
  // A ref, because state would let a second tap in before the next render.
  const busy = useRef(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy.current) return;
    busy.current = true;
    setSending(true);
    setMessage("");

    const form = new FormData(event.currentTarget);
    const failure = await signIn(String(form.get("email")), String(form.get("password")));
    if (failure === null) return;
    setMessage(failure);
    setSending(false);
    busy.current = false;
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-col gap-5 rounded-3xl bg-panel p-6">
      <div className="flex flex-col gap-2">
        <label htmlFor="email" className="font-semibold">
          Correo
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="username"
          required
          className={fieldStyle}
        />
      </div>
      <div className="flex flex-col gap-2">
        <label htmlFor="password" className="font-semibold">
          Contraseña
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete="current-password"
          required
          className={fieldStyle}
        />
      </div>
      {/* Always in the page, so that screen readers announce the text. */}
      <p role="alert" className="font-semibold empty:-mt-5">
        {message}
      </p>
      {/* aria-disabled keeps the focus on the button while sending. */}
      <button
        type="submit"
        aria-disabled={sending}
        className="min-h-15 rounded-2xl bg-action text-lg font-bold text-on-action focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-text aria-disabled:opacity-70"
      >
        {sending ? "Entrando…" : "Entrar"}
      </button>
    </form>
  );
}

/** Null when it worked, otherwise the message to show. */
async function signIn(email: string, password: string): Promise<string | null> {
  try {
    const result = await getSupabase()?.auth.signInWithPassword({ email, password });
    if (result && !result.error) return null;
    return loginErrorMessage(result?.error ?? {});
  } catch {
    return loginErrorMessage({});
  }
}
