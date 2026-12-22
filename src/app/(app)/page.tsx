import { SignOutButton } from "@/components/SignOutButton";

export default function TodayPage() {
  return (
    <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
      <h1 className="text-4xl font-bold">Hoy</h1>
      <p className="text-lg">La rutina llegará en la próxima versión.</p>
      <SignOutButton />
    </main>
  );
}
