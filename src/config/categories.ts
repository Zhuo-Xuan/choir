import type { ChoirCategory } from "@/types/library";

/**
 * The four choir categories shown on the home page.
 *
 * Change `name`, `description`, and `displayOrder` here whenever you want.
 * Leave `slug` as it is after you start sharing links. The slug is the
 * category address (/choir/category-1), so renaming the slug changes that
 * address.
 *
 * The SQL migration also inserts these four rows into Supabase.
 * Keep the slug values the same in both places.
 */
export const choirCategories: ChoirCategory[] = [
  {
    slug: "Chamber Choir",
    name: "Chamber Choir",
    description: "Blue2.",
    displayOrder: 1,
  },
  {
    slug: "Concert Choir",
    name: "Concert Choir",
    description: "Blue3.",
    displayOrder: 2,
  },
  {
    slug: "Saints Singers",
    name: "Saints Singers",
    description: "Blue1.",
    displayOrder: 3,
  },
  {
    slug: "Combined Choir",
    name: "Combined Choir",
    description: "EVERYONE PLEASE PRACTICE.",
    displayOrder: 4,
  },
];
