const memory = new Map<string, string>();

/**
 * localStorage, or the memory of this page for what the browser refuses to
 * store. supabase-js would keep its own private copy in that case, out of reach
 * of a sign-out; sharing one storage lets the app read and clear the session
 * wherever it is.
 */
export const sessionStore = {
  getItem(key: string): string | null {
    const kept = memory.get(key);
    if (kept !== undefined) return kept;
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  setItem(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
      memory.delete(key);
    } catch {
      memory.set(key, value);
    }
  },
  removeItem(key: string): void {
    memory.delete(key);
    try {
      localStorage.removeItem(key);
    } catch {
      // Blocked storage holds nothing to remove.
    }
  },
};
