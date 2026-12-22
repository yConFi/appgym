import { palette } from "./palette";

export type Theme = "system" | "light" | "dark";

export const THEME_STORAGE_KEY = "magnesia.theme";

export function parseTheme(value: string | null): Theme {
  return value === "light" || value === "dark" ? value : "system";
}

export function readStoredTheme(): Theme {
  try {
    return parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "system";
  }
}

export function storeTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    // Blocked storage: the choice lasts until the next load.
  }
}

/**
 * Sets data-theme on <html> and, for a manual choice, a theme-color that wins
 * over the media-query ones because it comes first in <head>. Any other value
 * means "follow the system".
 *
 * Must stay self-contained: its source is inlined in themeInitScript.
 */
export function applyTheme(theme: string | null, lightColor: string, darkColor: string): void {
  const root = document.documentElement;
  let meta = document.querySelector("meta[data-theme-override]");
  if (theme !== "light" && theme !== "dark") {
    root.removeAttribute("data-theme");
    meta?.remove();
    return;
  }
  root.setAttribute("data-theme", theme);
  if (!meta) {
    meta = document.createElement("meta");
    meta.setAttribute("name", "theme-color");
    meta.setAttribute("data-theme-override", "");
    document.head.prepend(meta);
  }
  meta.setAttribute("content", theme === "light" ? lightColor : darkColor);
}

/** Runs in <head> before the first paint, so a manual theme never flashes. */
export const themeInitScript = `try{(${applyTheme.toString()})(localStorage.getItem(${JSON.stringify(
  THEME_STORAGE_KEY,
)}),${JSON.stringify(palette.light.bg)},${JSON.stringify(palette.dark.bg)})}catch(e){}`;
