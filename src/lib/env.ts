export function readPublicEnv(
  source: Record<string, string | undefined>,
): { url: string; key: string } | null {
  const url = source.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = source.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  // This key ends up in the browser bundle, so a secret one must never pass.
  if (key?.startsWith("sb_secret_")) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY holds a secret key; use the publishable key.",
    );
  }
  return url && key ? { url, key } : null;
}
