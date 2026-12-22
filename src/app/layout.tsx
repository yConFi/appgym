import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque } from "next/font/google";
import { palette } from "@/lib/palette";
import { themeInitScript } from "@/lib/theme";
import "./globals.css";

const bricolage = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-bricolage",
});

export const metadata: Metadata = {
  title: "Magnesia",
  appleWebApp: { title: "Magnesia" },
  icons: { apple: { url: "/icons/apple-touch-icon.png", sizes: "180x180" } },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: palette.light.bg },
    { media: "(prefers-color-scheme: dark)", color: palette.dark.bg },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // suppressHydrationWarning: themeInitScript may set data-theme before React.
    <html lang="es" className={bricolage.variable} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
