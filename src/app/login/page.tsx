import { GuestGate } from "@/components/AuthGate";
import { LoginForm } from "@/components/LoginForm";

export default function LoginPage() {
  return (
    <GuestGate>
      <main className="mx-auto flex max-w-md flex-col gap-6 p-6">
        <h1 className="text-4xl font-bold">Magnesia</h1>
        <LoginForm />
      </main>
    </GuestGate>
  );
}
