// How the library is shown. Shared by the page (server) and the library (browser).
export type Layout = "list" | "gallery" | "map";

export const LAYOUT_COOKIE = "save-this-layout";

export function parseLayout(value: string | undefined): Layout {
  return value === "gallery" || value === "map" ? value : "list";
}
