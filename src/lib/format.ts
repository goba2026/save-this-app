const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

/** "Just now", "5m ago", "3h ago", "Yesterday", "Mar 4", "Mar 4, 2024" */
export function formatRelativeDate(iso: string, now = new Date()): string {
  const date = new Date(iso);
  const diff = now.getTime() - date.getTime();
  if (diff < MINUTE) return "Just now";
  if (diff < HOUR) return `${Math.floor(diff / MINUTE)}m ago`;
  if (diff < DAY && date.getDate() === now.getDate()) return `${Math.floor(diff / HOUR)}h ago`;
  if (diff < 2 * DAY && new Date(now.getTime() - DAY).getDate() === date.getDate()) return "Yesterday";
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(date.getFullYear() !== now.getFullYear() && { year: "numeric" }),
  });
}

export function formatFullDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

/** "priceRange" -> "Price range" */
export function humanizeKey(key: string): string {
  const spaced = key.replace(/([a-z])([A-Z])/g, "$1 $2").replace(/[_-]+/g, " ").toLowerCase();
  return spaced.charAt(0).toUpperCase() + spaced.slice(1);
}

/** Splits items (newest first) into "Today", "Yesterday", "This week", then one group per month. */
export function groupByDate<T extends { createdAt: string }>(items: T[], now = new Date()): { label: string; items: T[] }[] {
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const DAY_MS = 24 * 60 * 60 * 1000;
  const groups: { label: string; items: T[] }[] = [];

  for (const item of items) {
    const date = new Date(item.createdAt);
    const t = date.getTime();
    const label =
      t >= startOfToday
        ? "Today"
        : t >= startOfToday - DAY_MS
          ? "Yesterday"
          : t >= startOfToday - 6 * DAY_MS
            ? "This week"
            : date.toLocaleDateString(undefined, {
                month: "long",
                ...(date.getFullYear() !== now.getFullYear() && { year: "numeric" }),
              });
    const last = groups.at(-1);
    if (last?.label === label) last.items.push(item);
    else groups.push({ label, items: [item] });
  }
  return groups;
}
