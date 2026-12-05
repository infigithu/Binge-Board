import { NextResponse } from 'next/server';
import {
  listNotionCollections,
  listNotionEpisodes,
  importTvSeriesToNotion,
  updateEpisodeStatus,
} from '@/lib/notion-collections';

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const collectionId = searchParams.get('id');

    if (collectionId) {
      const collections = await listNotionCollections();
      const collection = collections.find((c) => c.id === collectionId || c.id.replace(/-/g, '') === collectionId);
      if (!collection) {
        return NextResponse.json({ error: 'Collection not found' }, { status: 404 });
      }

      const episodes = await listNotionEpisodes(collection.id);
      return NextResponse.json({
        collection,
        episodes,
      });
    }

    const collections = await listNotionCollections();
    return NextResponse.json({
      collections,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to fetch Notion collections' }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const tmdbId = Number(body.tmdbId);

    if (!tmdbId || isNaN(tmdbId)) {
      return NextResponse.json({ error: 'Valid tmdbId is required' }, { status: 400 });
    }

    const result = await importTvSeriesToNotion(tmdbId);
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to import series to Notion' }, { status: 500 });
  }
}

export async function PATCH(req: Request) {
  try {
    const body = await req.json();
    const { episodeId, status, watchedDate, personalRating } = body;

    if (!episodeId || !status) {
      return NextResponse.json({ error: 'episodeId and status are required' }, { status: 400 });
    }

    const result = await updateEpisodeStatus(episodeId, status, watchedDate, personalRating);
    return NextResponse.json({ success: true, updated: result.id });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to update episode in Notion' }, { status: 500 });
  }
}
