/**
 * Magnesia colours (design spec, section 12). globals.css repeats them as CSS
 * variables; contrast.test.ts fails if the two drift apart.
 * No imports here: scripts/generate-icons.mjs loads this file with plain Node.
 */
export const palette = {
  light: {
    bg: "#EAE5EF",
    panel: "#FBFAFC",
    text: "#2E1B36",
    action: "#5A2A6B",
    onAction: "#FFFFFF",
    pending: "#C3B5CB",
  },
  dark: {
    bg: "#2B1A33",
    panel: "#402B4B",
    text: "#F3EFF6",
    action: "#EFE6F4",
    onAction: "#2B1A33",
    pending: "#6B5277",
  },
} as const;
