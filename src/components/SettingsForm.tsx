"use client";

import { useEffect, useRef, useState, type SubmitEvent } from "react";
import { useUser } from "@/components/AuthGate";
import {
  createSupabaseSettingsRepository,
  SettingsError,
  type Settings,
} from "@/lib/settings/repository";
import { getSupabase } from "@/lib/supabase/client";

const panelStyle = "rounded-3xl bg-panel p-6";
const fieldStyle =
  "min-h-15 w-full min-w-0 appearance-none rounded-2xl border-2 border-text/60 bg-bg px-4 text-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-text";
const buttonStyle =
  "min-h-15 rounded-2xl bg-action text-lg font-bold text-on-action focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-text aria-disabled:opacity-70";

// AuthGate only renders its children when there is a client.
const repository = () => createSupabaseSettingsRepository(getSupabase()!);

export function SettingsForm() {
  const { id } = useUser();
  // The key starts from scratch if the user changes.
  return <SettingsOf key={id} userId={id} />;
}

/** Shows the form only once loaded: saving blanks would erase the stored dates. */
function SettingsOf({ userId }: { userId: string }) {
  const [settings, setSettings] = useState<Settings | "failed" | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let current = true;
    repository()
      .load(userId)
      .then(
        (loaded) => current && setSettings(loaded),
        () => current && setSettings("failed"),
      );
    return () => {
      current = false;
    };
  }, [userId, attempt]);

  function retry() {
    setSettings(null);
    setAttempt(attempt + 1);
  }

  if (settings === null) return <p className={panelStyle}>Cargando ajustes…</p>;
  if (settings === "failed") {
    return (
      <div className={`${panelStyle} flex flex-col gap-5`}>
        <p role="alert" className="font-semibold">
          No se han podido cargar los ajustes.
        </p>
        <button type="button" onClick={retry} className={buttonStyle}>
          Reintentar
        </button>
      </div>
    );
  }
  return <DatesForm userId={userId} initial={settings} />;
}

function DatesForm({ userId, initial }: { userId: string; initial: Settings }) {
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

    const form = event.currentTarget;
    const sent = readDates(form);
    const failure = await save(userId, sent);
    // The fields stay editable while saving, so the screen may be ahead by now.
    const shown = readDates(form);
    const pending = shown.routineStart !== sent.routineStart || shown.runStart !== sent.runStart;
    setMessage(failure ?? (pending ? "Hay cambios sin guardar." : "Guardado."));
    setSending(false);
    busy.current = false;
  }

  return (
    // The last message no longer applies once something is edited.
    <form
      onSubmit={handleSubmit}
      onChange={() => setMessage("")}
      className={`${panelStyle} flex flex-col gap-5`}
    >
      <DateField name="routineStart" label="Inicio de rutina" value={initial.routineStart} />
      <DateField name="runStart" label="Inicio de carrera" value={initial.runStart} />
      {/* Always in the page, so that screen readers announce the text. */}
      <p role="status" className="font-semibold empty:-mt-5">
        {message}
      </p>
      {/* aria-disabled keeps the focus on the button while sending. */}
      <button type="submit" aria-disabled={sending} className={buttonStyle}>
        {sending ? "Guardando…" : "Guardar"}
      </button>
    </form>
  );
}

function DateField({ name, label, value }: { name: string; label: string; value: string | null }) {
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={name} className="font-semibold">
        {label}
      </label>
      <input
        id={name}
        name={name}
        type="date"
        defaultValue={value ?? ""}
        className={fieldStyle}
      />
    </div>
  );
}

function readDates(form: HTMLFormElement): Settings {
  const data = new FormData(form);
  // An empty field means no date.
  return {
    routineStart: String(data.get("routineStart")) || null,
    runStart: String(data.get("runStart")) || null,
  };
}

/** Null when saved, otherwise the message to show. */
async function save(userId: string, settings: Settings): Promise<string | null> {
  try {
    await repository().save(userId, settings);
    return null;
  } catch (error) {
    return error instanceof SettingsError && error.network
      ? "No se ha guardado. Comprueba la conexión."
      : "No se ha guardado. Ha habido un error. Vuelve a probar.";
  }
}
