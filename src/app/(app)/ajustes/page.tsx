import { SettingsForm } from "@/components/SettingsForm";
import { SignOutButton } from "@/components/SignOutButton";
import { ThemeToggle } from "@/components/ThemeToggle";

export default function SettingsPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <h1 className="text-4xl font-bold">Ajustes</h1>
      <SettingsForm />
      <div className="rounded-3xl bg-panel p-6">
        <ThemeToggle />
      </div>
      <SignOutButton />
    </main>
  );
}
