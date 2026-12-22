/**
 * The headers sent with every response. next.config.ts applies them, so they are
 * fixed when the app is built.
 */
export function securityHeaders(
  supabaseUrl: string | null,
  isDev: boolean,
): { key: string; value: string }[] {
  const supabase = supabaseUrl && originOf(supabaseUrl);
  const policy = [
    "default-src 'self'",
    // 'unsafe-inline': Next.js puts inline scripts in every page, and so does the
    // theme script. Nonces would force rendering on the server for each request.
    // 'unsafe-eval': React needs it to debug in development.
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    // Next.js development tools add inline styles; the app itself has none.
    ...(isDev ? ["style-src 'self' 'unsafe-inline'"] : []),
    // The browser signs in and reads data from Supabase directly.
    `connect-src 'self'${supabase ? ` ${supabase}` : ""}`,
    "frame-ancestors 'none'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
  ];
  return [
    { key: "Content-Security-Policy", value: policy.join("; ") },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ];
}

/**
 * The scheme, host and port of an http(s) URL, or null. The URL parser lets ";"
 * and "," through in a host name, and in the policy they would start new rules.
 */
function originOf(url: string): string | null {
  if (!URL.canParse(url)) return null;
  const { origin } = new URL(url);
  return /^https?:\/\/([a-z0-9._-]+|\[[0-9a-f:.]+\])(:\d+)?$/.test(origin) ? origin : null;
}
