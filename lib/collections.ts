// lib/collections.ts
// Collections are stored in localStorage under the key "binge_collections".
// Supports both Movie/Franchise collections and Full TV Series with Season/Episode tracking.

export type CollectionItem = {
  tmdbId: number;
  tmdbType: 'movie' | 'tv';
  title: string;
  posterPath?: string | null;
};

export type TMDBEpisode = {
  id: number;
  seasonNumber: number;
  episodeNumber: number;
  name: string;
  overview: string;
  airDate?: string | null;
  runtime?: number | null;
  stillPath?: string | null;
};

export type TMDBSeason = {
  id: number;
  seasonNumber: number;
  name: string;
  overview: string;
  posterPath?: string | null;
  airDate?: string | null;
  episodeCount: number;
  episodes: TMDBEpisode[];
};

export type TMDBSeriesData = {
  tmdbId: number;
  title: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  overview: string;
  firstAirDate?: string | null;
  genres: string[];
  numberOfSeasons: number;
  numberOfEpisodes: number;
  seasons: TMDBSeason[];
};

export type Collection = {
  id: string;
  name: string;
  description: string;
  posterPath: string | null;
  backdropPath: string | null;
  tmdbCollectionId?: number; // links to an official TMDB movie collection
  tmdbSeriesId?: number;     // links to a TMDB TV series
  type?: 'franchise' | 'tv_series';
  seriesData?: TMDBSeriesData;
  watchedEpisodes?: Record<string, boolean>; // e.g. "s1_e1" -> true or "12345" -> true
  items: CollectionItem[];
  createdAt: string;
};

const STORAGE_KEY = 'binge_collections';

// Pre-seeded MCU collection
const MCU_SEED: Collection = {
  id: 'mcu',
  name: 'MCU',
  type: 'franchise',
  description: 'The Marvel Cinematic Universe in release order.',
  posterPath: '/9n2tJBplPbgR2ca05hS5CKXwP2c.jpg',
  backdropPath: '/7RyHsO4yDXtBv1zUU3mTpHeQ0d5.jpg',
  items: [
    { tmdbId: 1726,   tmdbType: 'movie', title: 'Iron Man' },
    { tmdbId: 1724,   tmdbType: 'movie', title: 'The Incredible Hulk' },
    { tmdbId: 10138,  tmdbType: 'movie', title: 'Iron Man 2' },
    { tmdbId: 10195,  tmdbType: 'movie', title: 'Thor' },
    { tmdbId: 1771,   tmdbType: 'movie', title: 'Captain America: The First Avenger' },
    { tmdbId: 24428,  tmdbType: 'movie', title: 'The Avengers' },
    { tmdbId: 68721,  tmdbType: 'movie', title: 'Iron Man 3' },
    { tmdbId: 76338,  tmdbType: 'movie', title: 'Thor: The Dark World' },
    { tmdbId: 100402, tmdbType: 'movie', title: 'Captain America: The Winter Soldier' },
    { tmdbId: 118340, tmdbType: 'movie', title: 'Guardians of the Galaxy' },
    { tmdbId: 99861,  tmdbType: 'movie', title: 'Avengers: Age of Ultron' },
    { tmdbId: 102899, tmdbType: 'movie', title: 'Ant-Man' },
    { tmdbId: 271110, tmdbType: 'movie', title: 'Captain America: Civil War' },
    { tmdbId: 284053, tmdbType: 'movie', title: 'Doctor Strange' },
    { tmdbId: 283995, tmdbType: 'movie', title: 'Guardians of the Galaxy Vol. 2' },
    { tmdbId: 315635, tmdbType: 'movie', title: 'Spider-Man: Homecoming' },
    { tmdbId: 284054, tmdbType: 'movie', title: 'Thor: Ragnarok' },
    { tmdbId: 284054, tmdbType: 'movie', title: 'Black Panther' },
    { tmdbId: 299536, tmdbType: 'movie', title: 'Avengers: Infinity War' },
    { tmdbId: 363088, tmdbType: 'movie', title: 'Ant-Man and the Wasp' },
    { tmdbId: 299537, tmdbType: 'movie', title: 'Captain Marvel' },
    { tmdbId: 299534, tmdbType: 'movie', title: 'Avengers: Endgame' },
    { tmdbId: 85271,  tmdbType: 'tv',    title: 'WandaVision' },
    { tmdbId: 88396,  tmdbType: 'tv',    title: 'The Falcon and the Winter Soldier' },
    { tmdbId: 84958,  tmdbType: 'tv',    title: 'Loki' },
    { tmdbId: 497698, tmdbType: 'movie', title: 'Black Widow' },
    { tmdbId: 91363,  tmdbType: 'tv',    title: 'What If...?' },
    { tmdbId: 566525, tmdbType: 'movie', title: 'Shang-Chi and the Legend of the Ten Rings' },
    { tmdbId: 524434, tmdbType: 'movie', title: 'Eternals' },
    { tmdbId: 88329,  tmdbType: 'tv',    title: 'Hawkeye' },
    { tmdbId: 634649, tmdbType: 'movie', title: 'Spider-Man: No Way Home' },
    { tmdbId: 92749,  tmdbType: 'tv',    title: 'Moon Knight' },
    { tmdbId: 616037, tmdbType: 'movie', title: 'Doctor Strange in the Multiverse of Madness' },
    { tmdbId: 92782,  tmdbType: 'tv',    title: 'Ms. Marvel' },
    { tmdbId: 616649, tmdbType: 'movie', title: 'Thor: Love and Thunder' },
    { tmdbId: 92783,  tmdbType: 'tv',    title: 'She-Hulk: Attorney at Law' },
    { tmdbId: 505642, tmdbType: 'movie', title: 'Black Panther: Wakanda Forever' },
    { tmdbId: 202555, tmdbType: 'tv',    title: 'Secret Invasion' },
    { tmdbId: 202556, tmdbType: 'tv',    title: 'Loki Season 2' },
    { tmdbId: 447365, tmdbType: 'movie', title: 'Guardians of the Galaxy Vol. 3' },
    { tmdbId: 577922, tmdbType: 'movie', title: 'Ant-Man and the Wasp: Quantumania' },
    { tmdbId: 609681, tmdbType: 'movie', title: 'The Marvels' },
    { tmdbId: 192265, tmdbType: 'tv',    title: 'Echo' },
    { tmdbId: 533535, tmdbType: 'movie', title: 'Deadpool & Wolverine' },
    { tmdbId: 215931, tmdbType: 'tv',    title: 'Agatha All Along' },
    { tmdbId: 822119, tmdbType: 'movie', title: 'Captain America: Brave New World' },
    { tmdbId: 209867, tmdbType: 'tv',    title: 'Daredevil: Born Again' },
    { tmdbId: 986056, tmdbType: 'movie', title: 'Thunderbolts*' },
  ],
  createdAt: new Date().toISOString(),
};

// Pre-seeded Breaking Bad series collection
const BREAKING_BAD_SEED: Collection = {
  id: 'breaking-bad',
  name: 'Breaking Bad',
  type: 'tv_series',
  tmdbSeriesId: 1396,
  description: 'Walter White, a New Mexico chemistry teacher, is diagnosed with Stage III cancer and turns to manufacturing methamphetamine.',
  posterPath: '/ztkUQFLlC19CCMYHW9o1zWhJRNq.jpg',
  backdropPath: '/tsRy63Mu5cu8etL1X7ZLyf7UP1M.jpg',
  items: [],
  watchedEpisodes: {
    '1396_s1_e1': true,
    '1396_s1_e2': true,
  },
  createdAt: new Date().toISOString(),
};

export function getCollections(): Collection[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    return JSON.parse(raw) as Collection[];
  } catch {
    return [];
  }
}

export function saveCollections(collections: Collection[]): void {
  if (typeof window === 'undefined') return;
  localStorage.setItem(STORAGE_KEY, JSON.stringify(collections));
}

export function getOrSeedCollections(): Collection[] {
  const existing = getCollections();
  if (existing.length > 0) {
    // If user has old storage without breaking bad, we can keep their list intact
    return existing;
  }
  // First time: seed with MCU and Breaking Bad
  const seeds = [MCU_SEED, BREAKING_BAD_SEED];
  saveCollections(seeds);
  return seeds;
}

export function getCollectionById(id: string): Collection | null {
  return getOrSeedCollections().find((c) => c.id === id) ?? null;
}

export function createCollection(
  data: Partial<Pick<Collection, 'id'>> & Omit<Collection, 'id' | 'createdAt'>
): Collection {
  const existing = getOrSeedCollections();
  const col: Collection = {
    ...data,
    id: data.id || crypto.randomUUID(),
    createdAt: new Date().toISOString(),
  };
  saveCollections([...existing, col]);
  return col;
}

export function updateCollection(id: string, patch: Partial<Collection>): void {
  const all = getOrSeedCollections();
  saveCollections(all.map((c) => (c.id === id ? { ...c, ...patch } : c)));
}

export function deleteCollection(id: string): void {
  saveCollections(getOrSeedCollections().filter((c) => c.id !== id));
}

export function toggleEpisodeWatchState(collectionId: string, episodeKey: string): boolean {
  const col = getCollectionById(collectionId);
  if (!col) return false;

  const currentMap = col.watchedEpisodes || {};
  const isWatched = !!currentMap[episodeKey];
  const updatedMap = {
    ...currentMap,
    [episodeKey]: !isWatched,
  };

  updateCollection(collectionId, { watchedEpisodes: updatedMap });
  return !isWatched;
}

export function toggleSeasonWatchState(
  collectionId: string,
  season: TMDBSeason,
  seriesId: number,
  targetState?: boolean
): void {
  const col = getCollectionById(collectionId);
  if (!col) return;

  const currentMap = { ...(col.watchedEpisodes || {}) };
  const allWatched = season.episodes.every(
    (ep) => !!currentMap[`${seriesId}_s${ep.seasonNumber}_e${ep.episodeNumber}`]
  );
  const nextState = targetState !== undefined ? targetState : !allWatched;

  for (const ep of season.episodes) {
    const key = `${seriesId}_s${ep.seasonNumber}_e${ep.episodeNumber}`;
    currentMap[key] = nextState;
  }

  updateCollection(collectionId, { watchedEpisodes: currentMap });
}
