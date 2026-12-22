import { TallyMarks } from "@/components/TallyMarks";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function Home() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <h1 className="text-4xl font-bold">Magnesia</h1>
      <section className="flex flex-col gap-4 rounded-3xl bg-panel p-6">
        <p>En construcción.</p>
        <TallyMarks done={3} total={5} />
      </section>
      <section className="rounded-3xl bg-panel p-6">
        <ThemeToggle />
      </section>
    </main>
  );
}
