"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { DownloadIcon, FileUpIcon, LogOutIcon, MoreHorizontalIcon, SheetIcon, SmartphoneIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

export function AppMenu({ authEnabled }: { authEnabled: boolean }) {
  const router = useRouter();

  async function signOut() {
    await fetch("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
    router.refresh();
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" aria-label="Menu">
          <MoreHorizontalIcon />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-56">
        <DropdownMenuItem asChild>
          <Link href="/connect">
            <SmartphoneIcon />
            Save from iPhone &amp; Mac
          </Link>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <Link href="/import">
            <FileUpIcon />
            Import bookmarks &amp; places
          </Link>
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuLabel>Back up your library</DropdownMenuLabel>
        <DropdownMenuItem asChild>
          <a href="/api/export?format=csv" download>
            <SheetIcon />
            Download spreadsheet (CSV)
          </a>
        </DropdownMenuItem>
        <DropdownMenuItem asChild>
          <a href="/api/export?format=json" download>
            <DownloadIcon />
            Download full backup (JSON)
          </a>
        </DropdownMenuItem>
        {authEnabled && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuItem onSelect={signOut}>
              <LogOutIcon />
              Sign out
            </DropdownMenuItem>
          </>
        )}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
