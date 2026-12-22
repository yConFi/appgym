"use client";

import { useRouter } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { watchAccess, type AccessState } from "@/lib/auth/session";
import { getSupabase, isConfigured } from "@/lib/supabase/client";

type User = { id: string; offline: boolean };

const UserContext = createContext<User | null>(null);

/** The person using the app. Only inside AuthGate. */
export function useUser(): User {
  const user = useContext(UserContext);
  if (!user) throw new Error("useUser needs AuthGate");
  return user;
}

/** Shows its children to the signed-in person, also offline; others go to /login. */
export function AuthGate({ children }: { children: ReactNode }) {
  return <Gate audience="user">{children}</Gate>;
}

/** Shows its children to nobody but guests; a signed-in person goes to /. */
export function GuestGate({ children }: { children: ReactNode }) {
  return <Gate audience="guest">{children}</Gate>;
}

type GateProps = { audience: "user" | "guest"; children: ReactNode };

function Gate(props: GateProps) {
  if (!isConfigured) return <Notice>Falta la configuración de la app.</Notice>;
  return <AccessCheck {...props} />;
}

function AccessCheck({ audience, children }: GateProps) {
  const router = useRouter();
  const [state, setState] = useState<AccessState | null>(null);
  const user = state && state.access !== "signed-out" ? state.user : null;
  const elsewhere = audience === "user" ? "/login" : "/";
  const misplaced = state !== null && (user !== null) !== (audience === "user");

  useEffect(() => {
    const supabase = getSupabase();
    return supabase ? watchAccess(supabase, setState) : undefined;
  }, []);

  // Fetched ahead so that the change of page also works if the network drops.
  useEffect(() => router.prefetch(elsewhere), [router, elsewhere]);

  useEffect(() => {
    if (misplaced) router.replace(elsewhere);
  }, [router, elsewhere, misplaced]);

  if (state === null || misplaced) return <Notice busy>Cargando…</Notice>;
  if (!user) return children;
  return (
    <UserContext value={user}>
      {user.offline && (
        <p role="status" className="bg-panel px-6 py-3 text-center font-semibold">
          Sin conexión
        </p>
      )}
      {children}
    </UserContext>
  );
}

function Notice({ busy, children }: { busy?: boolean; children: ReactNode }) {
  return (
    <main aria-busy={busy} className="mx-auto max-w-md p-6 text-lg">
      <p>{children}</p>
    </main>
  );
}
