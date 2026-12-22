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
  const origin = url ? parseOrigin(url) : null;
  // A typo here would otherwise only show up as a sign-in that fails.
  if (url && !origin) {
    // Never add the value: build logs are not a place for it.
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL must be an http(s) address with nothing after the host " +
        "or port, such as https://your-project.supabase.co",
    );
  }
  return origin && key ? { url: origin, key } : null;
}

/**
 * The normalised origin of a bare http(s) origin with an optional trailing slash,
 * or null for anything else. The pattern is checked before the URL parser, which
 * repairs typos such as "https:host" and accepts ";" and "," in a host name; in
 * the security policy those two would start new rules.
 */
export function parseOrigin(value: string): string | null {
  const bare = /^https?:\/\/([a-z0-9._-]+|\[[0-9a-f:.]+\])(:\d+)?\/?$/i;
  return bare.test(value) && URL.canParse(value) ? new URL(value).origin : null;
}
