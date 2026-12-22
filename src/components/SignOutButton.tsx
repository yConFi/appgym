"use client";

import { useRouter } from "next/navigation";
import { signOut } from "@/lib/auth/session";
import { getSupabase } from "@/lib/supabase/client";

export function SignOutButton() {
  const router = useRouter();

  function handleClick() {
    const supabase = getSupabase();
    if (supabase) signOut(supabase);
    router.replace("/login");
  }

  return (
    <button
      type="button"
      onClick={handleClick}
      className="min-h-13 rounded-2xl border-2 border-action px-6 font-semibold focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-text"
    >
      Cerrar sesión
    </button>
  );
}
