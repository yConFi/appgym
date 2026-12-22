import { AuthGate } from "@/components/AuthGate";
import { BottomNav } from "@/components/BottomNav";

export default function PrivateLayout({ children }: LayoutProps<"/">) {
  return (
    <AuthGate>
      {/* The padding is taller than BottomNav, so nothing ends up behind it. */}
      <div className="pb-24">{children}</div>
      <BottomNav />
    </AuthGate>
  );
}
