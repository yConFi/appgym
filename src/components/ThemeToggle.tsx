"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { palette } from "@/lib/palette";
import { applyTheme, parseTheme, readStoredTheme, storeTheme, type Theme } from "@/lib/theme";

// The highlight comes from <html data-theme>, set before the first paint, so it
// is right even before React knows the stored theme.
const options: { value: Theme; label: string; selected: string }[] = [
  {
    value: "system",
    label: "Sistema",
    selected: "[:root:not([data-theme])_&]:bg-action [:root:not([data-theme])_&]:text-on-action",
  },
  {
    value: "light",
    label: "Claro",
    selected: "[:root[data-theme=light]_&]:bg-action [:root[data-theme=light]_&]:text-on-action",
  },
  {
    value: "dark",
    label: "Oscuro",
    selected: "[:root[data-theme=dark]_&]:bg-action [:root[data-theme=dark]_&]:text-on-action",
  },
];

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
  return () => observer.disconnect();
}

const getSnapshot = () => parseTheme(document.documentElement.getAttribute("data-theme"));
const getServerSnapshot = () => null;

const apply = (theme: Theme) => applyTheme(theme, palette.light.bg, palette.dark.bg);

export function ThemeToggle() {
  const theme = useSyncExternalStore<Theme | null>(subscribe, getSnapshot, getServerSnapshot);

  // React's development remount resets <html> attributes; put the theme back.
  useLayoutEffect(() => apply(readStoredTheme()), []);

  return (
    <fieldset>
      <legend className="mb-2 font-semibold">Tema</legend>
      <div className="grid grid-cols-3 gap-1 rounded-2xl bg-bg p-1">
        {options.map(({ value, label, selected }) => (
          <label
            key={value}
            className={`flex min-h-13 cursor-pointer items-center justify-center rounded-xl font-semibold has-focus-visible:outline-3 has-focus-visible:outline-offset-2 has-focus-visible:outline-text ${selected}`}
          >
            <input
              type="radio"
              name="theme"
              value={value}
              checked={theme === value}
              onChange={() => {
                storeTheme(value);
                apply(value);
              }}
              className="sr-only"
            />
            <span>{label}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
