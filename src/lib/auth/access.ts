export type Access = "signed-in" | "offline" | "signed-out";

/** Offline only opens the app for the last known user; RLS still guards remote data. */
export function resolveAccess(input: {
  hasSession: boolean;
  networkError: boolean;
  lastUserId: string | null;
}): Access {
  if (input.hasSession) return "signed-in";
  return input.networkError && input.lastUserId ? "offline" : "signed-out";
}
