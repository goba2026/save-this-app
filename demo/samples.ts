import type { Collection, Item } from "@/lib/items/types";

// The made-up library every visitor to the demo starts with.

export interface DemoData {
  items: Item[];
  collections: Omit<Collection, "count">[];
}

type Sample = Pick<Item, "title" | "type" | "tags"> & Partial<Item> & { daysAgo: number };

const SAMPLES: Sample[] = [
  {
    daysAgo: 0,
    title: "Blue Lantern Noodles",
    type: "restaurant",
    url: "https://example.com/blue-lantern-noodles",
    summary: "A made-up noodle bar with hand-pulled noodles and a short, seasonal menu.",
    tags: ["noodles", "dinner"],
    status: "todo",
    favorite: true,
    notes: "Ask for the counter seats.",
    metadata: { cuisine: "Noodles", city: "New York", latitude: "40.7295", longitude: "-73.9870" },
    collectionIds: ["weekend"],
  },
  {
    daysAgo: 0,
    title: "Idea: a shelf that doubles as a room divider",
    type: "note",
    kind: "note",
    originalText: "Idea: a shelf that doubles as a room divider",
    tags: ["ideas", "home"],
  },
  {
    daysAgo: 1,
    title: "Sourdough",
    type: "article",
    url: "https://en.wikipedia.org/wiki/Sourdough",
    summary: "How naturally leavened bread works, from the starter to the finished loaf.",
    tags: ["baking", "how-to"],
  },
  {
    daysAgo: 2,
    title: "The High Line",
    type: "travel",
    url: "https://www.thehighline.org/",
    summary: "A public park built on a former elevated railway in Manhattan.",
    tags: ["parks", "walks"],
    status: "loved",
    favorite: true,
    metadata: { city: "New York", latitude: "40.7480", longitude: "-74.0048" },
    collectionIds: ["weekend"],
  },
  {
    daysAgo: 4,
    title: "Suspension bridge",
    type: "research",
    url: "https://en.wikipedia.org/wiki/Suspension_bridge",
    summary: "Why hanging a road from cables lets a bridge span such long distances.",
    tags: ["engineering", "bridges"],
  },
  {
    daysAgo: 9,
    title: "Corner Oven Bakery",
    type: "restaurant",
    url: "https://example.com/corner-oven-bakery",
    summary: "A made-up neighborhood bakery known for its morning buns.",
    tags: ["bakery", "breakfast"],
    status: "done",
    metadata: { cuisine: "Bakery", city: "New York", latitude: "40.7223", longitude: "-73.9874" },
    collectionIds: ["weekend"],
  },
  {
    daysAgo: 15,
    title: "Pride and Prejudice",
    type: "website",
    url: "https://www.gutenberg.org/ebooks/1342",
    summary: "The full novel, free to read online.",
    tags: ["books", "reading"],
    status: "todo",
    collectionIds: ["reading"],
  },
  {
    daysAgo: 40,
    title: "Astronomy Picture of the Day",
    type: "website",
    url: "https://apod.nasa.gov/apod/astropix.html",
    summary: "A new space photo every day, explained by an astronomer.",
    tags: ["space", "photos"],
    collectionIds: ["reading"],
  },
];

export function sampleData(now = new Date()): DemoData {
  return {
    collections: [
      { id: "reading", name: "Read and look", shareToken: null },
      { id: "weekend", name: "Weekend in New York", shareToken: null },
    ],
    items: SAMPLES.map(({ daysAgo, ...sample }, i) => {
      // A minute apart, so the order is stable.
      const savedAt = new Date(now.getTime() - daysAgo * 86_400_000 - i * 60_000).toISOString();
      return {
        id: `sample-${i + 1}`,
        kind: "link",
        url: null,
        originalText: null,
        description: null,
        summary: null,
        domain: sample.url ? new URL(sample.url).hostname.replace(/^www\./, "") : null,
        faviconUrl: null,
        imageUrl: null,
        metadata: {},
        notes: null,
        status: null,
        collectionIds: [],
        enrichedBy: "rules",
        favorite: false,
        createdAt: savedAt,
        updatedAt: savedAt,
        ...sample,
      };
    }),
  };
}
