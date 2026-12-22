import { AuthGate } from "@/components/AuthGate";

export default function PrivateLayout({ children }: LayoutProps<"/">) {
  return <AuthGate>{children}</AuthGate>;
}
