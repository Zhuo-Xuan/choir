import type { Song } from "@/types/library";

/**
 * Built-in practice songs shipped with the website.
 * Part files live in public/scores/<song id>/<part id>.musicxml and .mid.
 * These stay available on Vercel after this computer is off.
 * Only list vocal parts that exist for that song.
 */
const satbWithTwoSolos = [
  { id: "solo-1", name: "Solo 1" },
  { id: "solo-2", name: "Solo 2" },
  { id: "soprano", name: "Soprano" },
  { id: "alto", name: "Alto" },
  { id: "tenor", name: "Tenor" },
  { id: "bass", name: "Bass" },
];

export const sampleSongs: Song[] = [
  {
    id: "a-rumor-in-st-petersburg",
    title: "A Rumor in St. Petersburg",
    composer: "Stephen Flaherty",
    arranger: null,
    description: "Imported from a local choir PDF.",
    categorySlug: "chamber-choir",
    vocalParts: [
      { id: "soprano", name: "Soprano" },
      { id: "mezzo", name: "Mezzo" },
      { id: "alto", name: "Alto" },
      { id: "tenor", name: "Tenor" },
      { id: "baritone", name: "Baritone" },
      { id: "bass", name: "Bass" },
      { id: "dmitry", name: "Dmitry" },
      { id: "solo-1", name: "Solo 1" },
    ],
  },
  {
    id: "be-our-guest",
    title: "Be Our Guest",
    composer: "Alan Menken",
    arranger: null,
    description: "Imported from a local choir PDF.",
    categorySlug: "chamber-choir",
    vocalParts: satbWithTwoSolos,
  },
  {
    id: "from-now-on",
    title: "From Now On",
    composer: "Benj Pasek and Justin Paul",
    arranger: null,
    description: "Imported from a local choir PDF.",
    categorySlug: "chamber-choir",
    vocalParts: [
      { id: "solo-1", name: "Solo 1" },
      { id: "soprano", name: "Soprano" },
      { id: "alto", name: "Alto" },
      { id: "tenor", name: "Tenor" },
      { id: "bass", name: "Bass" },
    ],
  },
  {
    id: "one-day-more",
    title: "One Day More",
    composer: "Claude-Michel Schonberg",
    arranger: null,
    description: "Imported from a local choir PDF.",
    categorySlug: "chamber-choir",
    vocalParts: satbWithTwoSolos,
  },
  {
    id: "you-will-be-found",
    title: "You Will Be Found",
    composer: "Benj Pasek and Justin Paul",
    arranger: null,
    description: "Imported from a local choir PDF.",
    categorySlug: "combined-choir",
    vocalParts: satbWithTwoSolos,
  },
  {
    id: "dancing-queen",
    title: "Dancing Queen",
    composer: "Benny Andersson, Bjorn Ulvaeus and Stig Anderson",
    arranger: "Roger Emerson",
    description: "Imported from a local choir PDF.",
    categorySlug: "concert-choir",
    vocalParts: [
      { id: "part-i", name: "Part I" },
      { id: "part-ii", name: "Part II" },
      { id: "part-iii", name: "Part III" },
    ],
  },
  {
    id: "fixer-upper",
    title: "Fixer Upper",
    composer: "Kristen Anderson-Lopez and Robert Lopez",
    arranger: "Audrey Snyder",
    description: "Imported from a local choir PDF.",
    categorySlug: "concert-choir",
    vocalParts: [
      { id: "solo-1", name: "Solo 1" },
      { id: "solo-2", name: "Solo 2" },
      { id: "soprano", name: "Soprano" },
      { id: "alto", name: "Alto" },
      { id: "baritone", name: "Baritone" },
    ],
  },
  {
    id: "seussical-choral-medley",
    title: "Seussical the Musical: A Choral Medley",
    composer: "Stephen Flaherty",
    arranger: "Andy Beck",
    description: "Imported from a local choir PDF.",
    categorySlug: "concert-choir",
    vocalParts: [
      { id: "solo-1", name: "Solo 1" },
      { id: "solo-2", name: "Solo 2" },
      { id: "soprano", name: "Soprano" },
      { id: "alto", name: "Alto" },
      { id: "baritone", name: "Baritone" },
    ],
  },
];
