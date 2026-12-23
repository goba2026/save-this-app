import {
  BookOpenIcon,
  FileTextIcon,
  GlobeIcon,
  LucideIcon,
  MessageCircleIcon,
  PlaneIcon,
  PlayIcon,
  ShapesIcon,
  ShoppingBagIcon,
  StickyNoteIcon,
  UtensilsIcon,
} from "lucide-react";
import type { ItemType } from "@/lib/item-types";
import { cn } from "@/lib/utils";

export const TYPE_ICONS: Record<ItemType, LucideIcon> = {
  article: FileTextIcon,
  restaurant: UtensilsIcon,
  product: ShoppingBagIcon,
  travel: PlaneIcon,
  video: PlayIcon,
  social: MessageCircleIcon,
  research: BookOpenIcon,
  website: GlobeIcon,
  note: StickyNoteIcon,
  other: ShapesIcon,
};

export function TypeIcon({ type, className }: { type: ItemType; className?: string }) {
  const Icon = TYPE_ICONS[type] ?? ShapesIcon;
  return <Icon className={cn("size-4", className)} strokeWidth={1.75} />;
}
