/**
 * Flockify Album of the Year, by year. `id` is the winner's contest post.
 * Winners are linked by id because many were posted more than once, not all
 * are tagged "faoty", and artist names vary (OSEES / Thee Oh Sees).
 * null: that year's votes are still under review.
 */
export const WINNERS: Record<number, { id: string; artist: string; title: string } | null> = {
  2016: { id: "-KYvPUOjIkBdnbvsLXEW", artist: "Radiohead", title: "A Moon Shaped Pool" },
  2017: { id: "-L-YjwYpXas4etcHEIA9", artist: "Kendrick Lamar", title: "Damn" },
  2018: { id: "-LYjSNikc-_hbiYVyQej", artist: "Ty Segall", title: "Freedom's Goblin" },
  2019: null,
  2020: { id: "-MNe9XCuIh1gOXnEpuw9", artist: "Fiona Apple", title: "Fetch The Bolt Cutters" },
  2021: { id: "-Mpr67NkDj7-3pC_13v0", artist: "Floating Points / Pharoah Sanders", title: "Promises" },
  2022: { id: "-NIId_5OJh8ci8fTAGmC", artist: "Black Country, New Road", title: "Ants From Up There" },
  2023: { id: "-NmpWUFqcr-7-wcV6kwq", artist: "OSEES", title: "Intercepted Message" },
  2025: { id: "-ObZGQ_Ya8MlP9-hjMTr", artist: "Geese", title: "Getting Killed" },
};

const yearById = new Map(Object.entries(WINNERS).flatMap(([year, w]) => (w ? [[w.id, Number(year)] as const] : [])));

/** The year this post won FAOTY, if it did. */
export const winningYear = (albumId: string) => yearById.get(albumId);
