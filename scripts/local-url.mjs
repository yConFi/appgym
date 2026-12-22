const LOCAL_HOSTS = ["127.0.0.1", "localhost"];

/**
 * Whether a URL points at this machine. Compares the parsed host, because a
 * substring check would accept http://localhost.example.com.
 * @param {string | undefined} value
 */
export function isLocalUrl(value) {
  if (!value || !URL.canParse(value)) return false;
  const { protocol, hostname } = new URL(value);
  return /^https?:$/.test(protocol) && LOCAL_HOSTS.includes(hostname);
}
