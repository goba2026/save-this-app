import { CheckIcon, CircleDashedIcon, HeartIcon } from "lucide-react";
import { getItemStatusLabel, type ItemStatus } from "@/lib/item-status";
import { cn } from "@/lib/utils";

export const STATUS_STYLES: Record<ItemStatus, { icon: typeof CheckIcon; className: string }> = {
  todo: { icon: CircleDashedIcon, className: "text-sky-700 bg-sky-500/10 dark:text-sky-300" },
  done: { icon: CheckIcon, className: "text-emerald-700 bg-emerald-500/10 dark:text-emerald-300" },
  loved: { icon: HeartIcon, className: "text-rose-700 bg-rose-500/10 dark:text-rose-300" },
};

export function StatusBadge({ status, className }: { status: ItemStatus; className?: string }) {
  const { icon: Icon, className: tone } = STATUS_STYLES[status];
  return (
    <span className={cn("inline-flex h-5 shrink-0 items-center gap-1 rounded-md px-1.5 text-[11px] font-medium", tone, className)}>
      <Icon className="size-3" strokeWidth={2.25} />
      {getItemStatusLabel(status)}
    </span>
  );
}
