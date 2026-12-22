import type { Metadata } from "next";
import Link from "next/link";

export const metadata: Metadata = { title: "Página no encontrada" };

export default function NotFound() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <h1 className="text-4xl font-bold">Esta página no existe</h1>
      <p className="text-lg">Comprueba la dirección o vuelve al inicio.</p>
      <Link
        href="/"
        className="flex min-h-13 items-center justify-center rounded-2xl bg-action px-6 text-lg font-bold text-on-action focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-text"
      >
        Volver al inicio
      </Link>
    </main>
  );
}
