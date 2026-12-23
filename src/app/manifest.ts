import type { MetadataRoute } from "next";

// Lets "Add to Home Screen" open Save This like a regular app.
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Save This",
    short_name: "Save This",
    description: "Your searchable second brain for things you find online.",
    start_url: "/",
    display: "standalone",
    background_color: "#fcfcfb",
    theme_color: "#fcfcfb",
    icons: [{ src: "/apple-icon.png", sizes: "180x180", type: "image/png" }],
  };
}
