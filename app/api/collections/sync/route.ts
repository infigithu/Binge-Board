export const maxDuration = 300;

import { NextResponse } from 'next/server';
import { importTvSeriesToNotion } from '@/lib/notion-collections';

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const tmdbId = Number(body.tmdbId);

    if (!tmdbId || isNaN(tmdbId)) {
      return NextResponse.json({ error: 'A valid numeric tmdbId is required' }, { status: 400 });
    }

    const result = await importTvSeriesToNotion(tmdbId);
    return NextResponse.json(result);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to sync TV series to Notion' }, { status: 500 });
  }
}
