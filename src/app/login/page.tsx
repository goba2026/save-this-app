import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { Logo } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isAuthEnabled } from "@/lib/auth";

export const metadata: Metadata = { title: "Sign in · Save This" };

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  await connection(); // Check the password setting on every visit, not once at build time.
  if (!isAuthEnabled()) redirect("/");
  const { error, next } = await searchParams;

  return (
    <main className="flex min-h-dvh items-center justify-center px-4">
      <div className="w-full max-w-xs">
        <div className="mb-8 flex flex-col items-center gap-3 text-center">
          <Logo className="size-9" />
          <h1 className="text-lg font-semibold tracking-[-0.01em]">Save This</h1>
        </div>
        <form method="post" action="/api/auth/login" className="space-y-3">
          <input type="hidden" name="next" value={typeof next === "string" ? next : "/"} />
          <label htmlFor="password" className="sr-only">
            Password
          </label>
          <Input
            id="password"
            name="password"
            type="password"
            placeholder="Password"
            autoComplete="current-password"
            autoFocus
            required
            className="h-10"
            aria-invalid={Boolean(error)}
          />
          {error && <p className="text-sm text-destructive">That password isn&apos;t right.</p>}
          <Button type="submit" className="h-10 w-full">
            Sign in
          </Button>
        </form>
      </div>
    </main>
  );
}
