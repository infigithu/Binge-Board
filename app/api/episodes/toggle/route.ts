import { NextResponse } from 'next/server';
import { updateEpisodeStatus } from '@/lib/notion-collections';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { episodeId, status, watchedDate, personalRating } = body;

    if (!episodeId || !status) {
      return NextResponse.json({ error: 'episodeId and status are required' }, { status: 400 });
    }

    if (status !== 'Watched' && status !== 'Unwatched') {
      return NextResponse.json({ error: 'status must be "Watched" or "Unwatched"' }, { status: 400 });
    }

    const effectiveDate = status === 'Watched'
      ? (watchedDate || new Date().toISOString().split('T')[0])
      : null;

    const result = await updateEpisodeStatus(
      episodeId,
      status,
      effectiveDate,
      personalRating
    );

    return NextResponse.json({
      success: true,
      episodeId,
      status,
      watchedDate: effectiveDate,
      notionPageId: result.id,
    });
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to toggle episode in Notion' }, { status: 500 });
  }
}
