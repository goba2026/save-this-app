import { cn } from "@/lib/utils";

export function Logo({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("size-6", className)} aria-hidden>
      <rect width="24" height="24" rx="6" className="fill-foreground" />
      <path
        d="M8 6.5h8a.5.5 0 0 1 .5.5v10.8a.3.3 0 0 1-.48.24L12 15l-4.02 3.04a.3.3 0 0 1-.48-.24V7a.5.5 0 0 1 .5-.5Z"
        className="fill-background"
      />
    </svg>
  );
}
