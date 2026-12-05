// Tiny module-level store so a Notion sync keeps running (and reporting progress)
// even after the "Create Collection" modal is closed or the user navigates around.
import { createCollection, TMDBSeriesData } from '@/lib/collections';

export type SyncJob = {
  key: string;
  tmdbId: number;
  name: string;
  description: string;
  poster?: string | null;
  backdrop?: string | null;
  seriesData?: TMDBSeriesData | null;
  status: 'syncing' | 'done' | 'error';
  message: string;
};

let jobs: SyncJob[] = [];
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

export function getSyncJobs() { return jobs; }

export function subscribeSync(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}

function update(key: string, patch: Partial<SyncJob>) {
  jobs = jobs.map((j) => (j.key === key ? { ...j, ...patch } : j));
  emit();
}

export function dismissSyncJob(key: string) {
  jobs = jobs.filter((j) => j.key !== key);
  emit();
}

export function startTvSync(
  input: Omit<SyncJob, 'key' | 'status' | 'message'>,
  onDone?: () => void
) {
  const key = `sync-${input.tmdbId}`;
  if (jobs.some((j) => j.key === key && j.status === 'syncing')) return;
  jobs = [
    ...jobs.filter((j) => j.key !== key),
    { ...input, key, status: 'syncing', message: 'Syncing episodes to Notion…' },
  ];
  emit();

  (async () => {
    try {
      const res = await fetch('/api/collections/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ tmdbId: input.tmdbId }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to sync TV series to Notion');

      createCollection({
        id: data.collectionId ? data.collectionId.replace(/-/g, '') : undefined,
        name: input.name.trim(),
        description: input.description.trim(),
        type: 'tv_series',
        tmdbSeriesId: input.tmdbId,
        seriesData: input.seriesData || undefined,
        posterPath: input.poster || null,
        backdropPath: input.backdrop || null,
        items: [],
        watchedEpisodes: {},
      });

      update(key, {
        status: 'done',
        message: data.alreadyExists
          ? 'Already in Notion'
          : `Synced ${data.importedEpisodesCount || 'all'} episodes`,
      });
      onDone?.();
      setTimeout(() => dismissSyncJob(key), 2500);
    } catch (e: any) {
      update(key, { status: 'error', message: e.message || 'Error syncing with Notion' });
    }
  })();
}
