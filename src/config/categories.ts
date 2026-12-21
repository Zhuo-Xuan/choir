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
    slug: "category-1",
    name: "Choir Category 1",
    description: "A temporary category for the first choir group.",
    displayOrder: 1,
  },
  {
    slug: "category-2",
    name: "Choir Category 2",
    description: "A temporary category for the second choir group.",
    displayOrder: 2,
  },
  {
    slug: "category-3",
    name: "Choir Category 3",
    description: "A temporary category for the third choir group.",
    displayOrder: 3,
  },
  {
    slug: "category-4",
    name: "Choir Category 4",
    description: "A temporary category for the fourth choir group.",
    displayOrder: 4,
  },
];
