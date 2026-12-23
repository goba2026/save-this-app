import { Logo } from "@/components/logo";

export default function SharedListNotFound() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-3 px-4 text-center">
      <Logo className="size-8" />
      <h1 className="mt-2 text-base font-semibold">This list isn&apos;t available</h1>
      <p className="max-w-xs text-sm text-muted-foreground">The link may be wrong, or its owner stopped sharing it.</p>
    </main>
  );
}
