import Link from "next/link";
import { AppMenu } from "@/components/app-menu";
import { Logo } from "@/components/logo";
import { ThemeToggle } from "@/components/theme-toggle";
import { isAuthEnabled } from "@/lib/auth";

export function AppHeader() {
  return (
    <header className="flex h-16 items-center justify-between sm:h-20">
      <Link href="/" className="flex items-center gap-2.5 rounded-md outline-none focus-visible:ring-2 focus-visible:ring-ring/40">
        <Logo />
        <span className="text-[15px] font-semibold tracking-[-0.01em]">Save This</span>
      </Link>
      <nav className="flex items-center gap-1">
        <ThemeToggle />
        <AppMenu authEnabled={isAuthEnabled()} />
      </nav>
    </header>
  );
}
