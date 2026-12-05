import { NextResponse } from 'next/server';
import { tmdb, tmdbEnabled } from '@/lib/tmdb';

export async function GET(req: Request) {
  const id = new URL(req.url).searchParams.get('id');
  if (!id) return NextResponse.json({ error: 'id required' }, { status: 400 });
  if (!tmdbEnabled()) return NextResponse.json({ error: 'TMDB not configured' }, { status: 503 });
  try {
    const data = await tmdb(`/collection/${id}`, { language: 'en-US' });
    return NextResponse.json(data);
  } catch (e: any) {
    return NextResponse.json({ error: e.message }, { status: 500 });
  }
}
