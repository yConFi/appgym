export function readPublicEnv(
  source: Record<string, string | undefined>,
): { url: string; key: string } | null {
  const url = source.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = source.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim();
  // This key ends up in the browser bundle, where a secret or service_role key
  // would give anyone all the data. So only the publishable form passes.
  if (key && !/^sb_publishable_[A-Za-z0-9_-]+$/.test(key)) {
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY must be the publishable key, which starts " +
        "with sb_publishable_, without quotes. This value is public: never put a secret key " +
        "or a legacy service_role or anon key in it.",
    );
  }
  const origin = url ? parseOrigin(url) : null;
  // A typo here would otherwise only show up as a sign-in that fails.
  if (url && !origin) {
    // Never add the value: build logs are not a place for it.
    throw new Error(
      "NEXT_PUBLIC_SUPABASE_URL must be an address with nothing after the host or port, " +
        "such as https://your-project.supabase.co. It needs https; http only for localhost " +
        "and 127.0.0.1.",
    );
  }
  return origin && key ? { url: origin, key } : null;
}

/**
 * The normalised origin of a bare http(s) origin with an optional trailing slash,
 * or null for anything else. Plain http is only for this machine, because the
 * password travels to this address. The pattern is checked before the URL parser,
 * which repairs typos such as "https:host" and accepts ";" and "," in a host name;
 * in the security policy those two would start new rules. "_" and IPv6 addresses
 * are left out because the policy cannot name them.
 */
export function parseOrigin(value: string): string | null {
  const bare = /^https?:\/\/[a-z0-9.-]+(:\d+)?\/?$/i;
  if (!bare.test(value) || !URL.canParse(value)) return null;
  const { protocol, hostname, origin } = new URL(value);
  const local = hostname === "localhost" || hostname === "127.0.0.1";
  return protocol === "https:" || local ? origin : null;
}
