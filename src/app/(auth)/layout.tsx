import Link from "next/link";
import { Logo } from "@/components/brand/logo";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-background">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top_left,_hsl(var(--cream))_0%,_transparent_50%)]" />
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_bottom_right,_hsl(var(--muted))_0%,_transparent_40%)]" />

      <div className="relative flex min-h-screen flex-col items-center justify-center px-4 py-12">
        <Logo href="/" size="lg" className="mb-10" />

        <div className="w-full max-w-md">{children}</div>

        <p className="mt-10 text-center text-xs text-muted-foreground">
          &copy; {new Date().getFullYear()} HireFlow AI. All rights reserved.
        </p>
      </div>
    </div>
  );
}
