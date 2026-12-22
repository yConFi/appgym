"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

const pages = [
  { href: "/", label: "Hoy" },
  { href: "/ajustes", label: "Ajustes" },
] as const;

/** Fixed to the bottom; the layout leaves room for it under the content. */
export function BottomNav() {
  const pathname = usePathname();

  return (
    <nav
      aria-label="Principal"
      className="fixed inset-x-0 bottom-0 border-t-2 border-text/20 bg-panel pb-[env(safe-area-inset-bottom)]"
    >
      <ul className="mx-auto grid max-w-md grid-cols-2 gap-2 px-6 py-2">
        {pages.map(({ href, label }) => {
          const current = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={current ? "page" : undefined}
                className={`flex min-h-13 flex-col items-center justify-center gap-1 rounded-2xl text-lg focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-text ${current ? "font-bold" : "font-medium"}`}
              >
                {label}
                {/* A stroke under the current page: a shape, not only a colour. */}
                <span
                  aria-hidden="true"
                  className={`h-1 w-8 rounded-full ${current ? "bg-action" : ""}`}
                />
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
