import { NextResponse } from 'next/server';
import { tmdb, tmdbEnabled } from '@/lib/tmdb';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const id = searchParams.get('id');
  if (!id) {
    return NextResponse.json({ error: 'TV series id is required' }, { status: 400 });
  }

  if (!tmdbEnabled()) {
    return NextResponse.json({ error: 'TMDB is not configured' }, { status: 503 });
  }

  try {
    // 1. Fetch TV series basic details
    const show = await tmdb(`/tv/${id}`, { language: 'en-US' });

    // 2. Filter seasons (include main seasons, ignore season 0 if empty)
    const rawSeasons: any[] = show.seasons || [];
    const validSeasons = rawSeasons.filter(
      (s) => s.season_number > 0 || (s.season_number === 0 && s.episode_count > 0)
    );

    // 3. Fetch each season's episodes in parallel
    const seasonsWithEpisodes = await Promise.all(
      validSeasons.map(async (s) => {
        try {
          const seasonData = await tmdb(`/tv/${id}/season/${s.season_number}`, { language: 'en-US' });
          const episodes = (seasonData.episodes || []).map((ep: any) => ({
            id: ep.id,
            seasonNumber: ep.season_number,
            episodeNumber: ep.episode_number,
            name: ep.name || `Episode ${ep.episode_number}`,
            overview: ep.overview || '',
            airDate: ep.air_date || null,
            runtime: ep.runtime || null,
            stillPath: ep.still_path || null,
          }));

          return {
            id: s.id,
            seasonNumber: s.season_number,
            name: s.name || `Season ${s.season_number}`,
            overview: s.overview || '',
            posterPath: s.poster_path || null,
            airDate: s.air_date || null,
            episodeCount: episodes.length || s.episode_count || 0,
            episodes,
          };
        } catch {
          return {
            id: s.id,
            seasonNumber: s.season_number,
            name: s.name || `Season ${s.season_number}`,
            overview: s.overview || '',
            posterPath: s.poster_path || null,
            airDate: s.air_date || null,
            episodeCount: s.episode_count || 0,
            episodes: [],
          };
        }
      })
    );

    // Calculate actual total episodes fetched
    const totalEpisodes = seasonsWithEpisodes.reduce(
      (sum, s) => sum + (s.episodes.length || s.episodeCount || 0),
      0
    );

    const seriesData = {
      tmdbId: show.id,
      title: show.name || show.original_name || 'Untitled Series',
      posterPath: show.poster_path || null,
      backdropPath: show.backdrop_path || null,
      overview: show.overview || '',
      firstAirDate: show.first_air_date || null,
      genres: (show.genres || []).map((g: any) => g.name),
      numberOfSeasons: show.number_of_seasons || seasonsWithEpisodes.length,
      numberOfEpisodes: show.number_of_episodes || totalEpisodes,
      seasons: seasonsWithEpisodes,
    };

    return NextResponse.json(seriesData);
  } catch (e: any) {
    return NextResponse.json({ error: e.message || 'Failed to fetch TV details' }, { status: 500 });
  }
}
