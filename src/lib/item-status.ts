// Where an item stands for you. To add a status, add an entry here.
export const ITEM_STATUSES = [
  { id: "todo", label: "Want to try" },
  { id: "done", label: "Tried" },
  { id: "loved", label: "Loved" },
] as const;

export type ItemStatus = (typeof ITEM_STATUSES)[number]["id"];

export const ITEM_STATUS_IDS = ITEM_STATUSES.map((s) => s.id) as [ItemStatus, ...ItemStatus[]];

export function isItemStatus(value: unknown): value is ItemStatus {
  return typeof value === "string" && ITEM_STATUS_IDS.includes(value as ItemStatus);
}

export function getItemStatusLabel(status: ItemStatus): string {
  return ITEM_STATUSES.find((s) => s.id === status)?.label ?? status;
}
