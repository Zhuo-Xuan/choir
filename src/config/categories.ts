import type { ChoirCategory } from "@/types/library";

/**
 * The four choir categories shown on the home page.
 *
 * Change `name`, `description`, and `displayOrder` here whenever you want.
 * Keep `slug` short, lowercase, and without spaces. The slug is the
 * category address, for example /choir/chamber-choir.
 *
 * The SQL migration also inserts these four rows into Supabase.
 * Keep the slug values the same in both places.
 */
export const choirCategories: ChoirCategory[] = [
  {
    slug: "chamber-choir",
    name: "Chamber Choir",
    description: "Blue2.",
    displayOrder: 1,
  },
  {
    slug: "concert-choir",
    name: "Concert Choir",
    description: "Blue3.",
    displayOrder: 2,
  },
  {
    slug: "saints-singers",
    name: "Saints Singers",
    description: "Blue1.",
    displayOrder: 3,
  },
  {
    slug: "combined-choir",
    name: "Combined Choir",
    description: "EVERYONE PLEASE PRACTICE.",
    displayOrder: 4,
  },
];
