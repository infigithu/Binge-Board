import { tmdb } from './tmdb';

const NOTION_API = 'https://api.notion.com/v1';
const NOTION_VERSION = '2022-06-28';

function getHeaders() {
  const apiKey = process.env.NOTION_API_KEY;
  if (!apiKey) throw new Error('NOTION_API_KEY is not configured');
  return {
    'Authorization': `Bearer ${apiKey}`,
    'Notion-Version': NOTION_VERSION,
    'Content-Type': 'application/json',
  };
}

async function notionFetch(path: string, init?: RequestInit) {
  const r = await fetch(`${NOTION_API}${path}`, {
    ...init,
    headers: {
      ...getHeaders(),
      ...(init?.headers || {}),
    },
    cache: 'no-store',
  });

  const json = await r.json();
  if (!r.ok) {
    throw new Error(json.message || `Notion ${r.status}: ${JSON.stringify(json)}`);
  }
  return json;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type NotionCollectionRecord = {
  id: string;
  name: string;
  tmdbId: number | null;
  type: string | null;
  poster: string | null;
  backdrop: string | null;
  overview: string;
  totalSeasons: number | null;
  totalEpisodes: number | null;
  url?: string;
  createdTime?: string;
};

export type NotionEpisodeRecord = {
  id: string;
  name: string;
  tmdbEpisodeId: number | null;
  seasonNumber: number | null;
  episodeNumber: number | null;
  episodeName: string;
  airDate: string | null;
  runtime: number | null;
  overview: string;
  stillImage: string | null;
  status: 'Unwatched' | 'Watched' | string;
  watchedDate: string | null;
  personalRating: number | null;
  collectionId: string | null;
};

export function getCollectionsDbId(): string {
  const id = process.env.NOTION_COLLECTIONS_DB_ID;
  if (!id) throw new Error('NOTION_COLLECTIONS_DB_ID is not configured');
  return id;
}

export function getEpisodesDbId(): string {
  const id = process.env.NOTION_EPISODES_DB_ID;
  if (!id) throw new Error('NOTION_EPISODES_DB_ID is not configured');
  return id;
}

function extractPlainText(richTextProp: any): string {
  if (!richTextProp) return '';
  if (Array.isArray(richTextProp)) {
    return richTextProp.map((t: any) => t.plain_text || t.text?.content || '').join('');
  }
  if (richTextProp.rich_text) {
    return extractPlainText(richTextProp.rich_text);
  }
  if (richTextProp.title) {
    return extractPlainText(richTextProp.title);
  }
  return '';
}

export async function listNotionCollections(): Promise<NotionCollectionRecord[]> {
  const dbId = getCollectionsDbId();
  const res = await notionFetch(`/databases/${dbId}/query`, {
    method: 'POST',
    body: JSON.stringify({
      page_size: 100,
      sorts: [{ timestamp: 'created_time', direction: 'descending' }],
    }),
  });

  return (res.results || []).map((page: any) => {
    const p = page.properties || {};
    return {
      id: page.id,
      name: extractPlainText(p.Name),
      tmdbId: p['TMDB ID']?.number ?? null,
      type: p.Type?.select?.name ?? null,
      poster: p.Poster?.url ?? null,
      backdrop: p.Backdrop?.url ?? null,
      overview: extractPlainText(p.Overview),
      totalSeasons: p['Total Seasons']?.number ?? null,
      totalEpisodes: p['Total Episodes']?.number ?? null,
      url: page.url,
      createdTime: page.created_time,
    };
  });
}

export async function listNotionEpisodes(collectionPageId?: string): Promise<NotionEpisodeRecord[]> {
  const dbId = getEpisodesDbId();
  const body: any = {
    page_size: 100,
    sorts: [
      { property: 'Season Number', direction: 'ascending' },
      { property: 'Episode Number', direction: 'ascending' },
    ],
  };

  if (collectionPageId) {
    body.filter = {
      property: 'Collection',
      relation: {
        contains: collectionPageId,
      },
    };
  }

  let cursor: string | undefined;
  const episodes: NotionEpisodeRecord[] = [];

  do {
    if (cursor) body.start_cursor = cursor;
    const res = await notionFetch(`/databases/${dbId}/query`, {
      method: 'POST',
      body: JSON.stringify(body),
    });

    for (const page of res.results || []) {
      const p = page.properties || {};
      episodes.push({
        id: page.id,
        name: extractPlainText(p.Name),
        tmdbEpisodeId: p['TMDB Episode ID']?.number ?? null,
        seasonNumber: p['Season Number']?.number ?? null,
        episodeNumber: p['Episode Number']?.number ?? null,
        episodeName: extractPlainText(p['Episode Name']),
        airDate: p['Air Date']?.date?.start ?? null,
        runtime: p.Runtime?.number ?? null,
        overview: extractPlainText(p.Overview),
        stillImage: p['Still Image']?.url ?? null,
        status: p.Status?.select?.name ?? 'Unwatched',
        watchedDate: p['Watched Date']?.date?.start ?? null,
        personalRating: p['Personal Rating']?.number ?? null,
        collectionId: p.Collection?.relation?.[0]?.id ?? null,
      });
    }

    cursor = res.has_more ? res.next_cursor : undefined;
  } while (cursor);

  return episodes;
}

export async function importTvSeriesToNotion(tmdbId: number) {
  const collectionsDbId = getCollectionsDbId();
  const episodesDbId = getEpisodesDbId();

  // 1. Fetch TV series basic details from TMDB
  const show = await tmdb(`/tv/${tmdbId}`, { language: 'en-US' });
  const title = show.name || show.original_name || 'Untitled Series';

  // 2. Duplicate check in Notion Collections database
  const existingCollections = await listNotionCollections();
  const existing = existingCollections.find((c) => c.tmdbId === tmdbId);
  if (existing) {
    return {
      alreadyExists: true,
      collection: existing,
      message: `"${title}" is already in your Notion Collections database.`,
    };
  }

  // 3. Filter valid seasons
  const rawSeasons: any[] = show.seasons || [];
  const validSeasons = rawSeasons.filter(
    (s) => s.season_number > 0 || (s.season_number === 0 && s.episode_count > 0)
  );

  // Fetch season and episode structures from TMDB
  const seasonsWithEpisodes = await Promise.all(
    validSeasons.map(async (s) => {
      try {
        const seasonData = await tmdb(`/tv/${tmdbId}/season/${s.season_number}`, { language: 'en-US' });
        return {
          seasonNumber: s.season_number,
          name: s.name || `Season ${s.season_number}`,
          episodes: seasonData.episodes || [],
        };
      } catch {
        return {
          seasonNumber: s.season_number,
          name: s.name || `Season ${s.season_number}`,
          episodes: [],
        };
      }
    })
  );

  const totalEpisodesCount = seasonsWithEpisodes.reduce(
    (sum, s) => sum + s.episodes.length,
    0
  );

  const posterUrl = show.poster_path ? `https://image.tmdb.org/t/p/w500${show.poster_path}` : null;
  const backdropUrl = show.backdrop_path ? `https://image.tmdb.org/t/p/w1280${show.backdrop_path}` : null;
  const overview = (show.overview || '').slice(0, 2000);

  // 4. Create Collection Page in Notion
  const collectionPage = await notionFetch('/pages', {
    method: 'POST',
    body: JSON.stringify({
      parent: {
        database_id: collectionsDbId,
      },
      properties: {
        'Name': {
          title: [{ text: { content: title } }],
        },
        'TMDB ID': {
          number: tmdbId,
        },
        'Type': {
          select: { name: 'TV Series' },
        },
        ...(posterUrl ? { 'Poster': { url: posterUrl } } : {}),
        ...(backdropUrl ? { 'Backdrop': { url: backdropUrl } } : {}),
        ...(overview ? { 'Overview': { rich_text: [{ text: { content: overview } }] } } : {}),
        'Total Seasons': {
          number: show.number_of_seasons || validSeasons.length,
        },
        'Total Episodes': {
          number: show.number_of_episodes || totalEpisodesCount,
        },
      },
    }),
  });

  const collectionPageId = collectionPage.id;

  // 5. Populate Episodes into Notion with 350ms throttle between calls
  let importedEpisodesCount = 0;

  for (const s of seasonsWithEpisodes) {
    for (const ep of s.episodes) {
      const epName = ep.name || `Episode ${ep.episode_number}`;
      const epCode = `S${s.seasonNumber < 10 ? '0' + s.seasonNumber : s.seasonNumber}E${
        ep.episode_number < 10 ? '0' + ep.episode_number : ep.episode_number
      }`;
      // Prefix with the series name so episodes from different series stay distinguishable in Notion.
      const epTitle = `${title} · ${epCode} - ${epName}`;
      const epOverview = (ep.overview || '').slice(0, 2000);
      const stillUrl = ep.still_path ? `https://image.tmdb.org/t/p/w500${ep.still_path}` : null;

      await notionFetch('/pages', {
        method: 'POST',
        body: JSON.stringify({
          parent: {
            database_id: episodesDbId,
          },
          properties: {
            'Name': {
              title: [{ text: { content: epTitle } }],
            },
            'TMDB Episode ID': {
              number: ep.id,
            },
            'Season Number': {
              number: s.seasonNumber,
            },
            'Episode Number': {
              number: ep.episode_number,
            },
            'Episode Name': {
              rich_text: [{ text: { content: epName.slice(0, 2000) } }],
            },
            ...(ep.air_date ? { 'Air Date': { date: { start: ep.air_date } } } : {}),
            ...(typeof ep.runtime === 'number' ? { 'Runtime': { number: ep.runtime } } : {}),
            ...(epOverview ? { 'Overview': { rich_text: [{ text: { content: epOverview } }] } } : {}),
            ...(stillUrl ? { 'Still Image': { url: stillUrl } } : {}),
            'Status': {
              select: { name: 'Unwatched' },
            },
            'Collection': {
              relation: [{ id: collectionPageId }],
            },
          },
        }),
      });

      importedEpisodesCount++;

      // 350ms rate limit throttle
      await sleep(350);
    }
  }

  return {
    success: true,
    collectionId: collectionPageId,
    title,
    totalSeasons: show.number_of_seasons || validSeasons.length,
    importedEpisodesCount,
  };
}

export async function updateEpisodeStatus(
  episodePageId: string,
  status: 'Watched' | 'Unwatched',
  watchedDate?: string | null,
  personalRating?: number | null
) {
  const body: any = {
    properties: {
      'Status': {
        select: { name: status },
      },
      'Watched Date': {
        date: status === 'Watched' ? { start: watchedDate || new Date().toISOString().split('T')[0] } : null,
      },
    },
  };

  if (personalRating !== undefined) {
    body.properties['Personal Rating'] = {
      number: personalRating,
    };
  }

  return notionFetch(`/pages/${episodePageId}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}
