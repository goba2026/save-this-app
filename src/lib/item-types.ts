// The single source of truth for item types.
// To add a new type: add an entry here and an icon in components/type-icon.tsx.
export const ITEM_TYPES = [
  { id: "article", label: "Article", plural: "Articles" },
  { id: "restaurant", label: "Restaurant", plural: "Restaurants" },
  { id: "product", label: "Product", plural: "Products" },
  { id: "travel", label: "Travel", plural: "Travel" },
  { id: "video", label: "Video", plural: "Videos" },
  { id: "social", label: "Social", plural: "Social" },
  { id: "research", label: "Research", plural: "Research" },
  { id: "website", label: "Website", plural: "Websites" },
  { id: "note", label: "Note", plural: "Notes" },
  { id: "other", label: "Other", plural: "Other" },
] as const;

export type ItemType = (typeof ITEM_TYPES)[number]["id"];

export const ITEM_TYPE_IDS = ITEM_TYPES.map((t) => t.id) as [
  ItemType,
  ...ItemType[],
];

export function isItemType(value: unknown): value is ItemType {
  return typeof value === "string" && ITEM_TYPE_IDS.includes(value as ItemType);
}

export function getItemTypeLabel(type: ItemType): string {
  return ITEM_TYPES.find((t) => t.id === type)?.label ?? "Other";
}

/** Accepts loose input like "Restaurants" or "RESTAURANT" and maps it to an ItemType. */
export function normalizeItemType(value: string | null | undefined): ItemType {
  if (!value) return "other";
  const v = value.trim().toLowerCase();
  const match = ITEM_TYPES.find(
    (t) => t.id === v || t.label.toLowerCase() === v || t.plural.toLowerCase() === v,
  );
  return match?.id ?? "other";
}
