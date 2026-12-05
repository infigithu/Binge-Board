'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Layers, Plus, Trash2, ArrowRight, CheckCircle2, Film, Tv, Sparkles, Loader2, X, AlertCircle
} from 'lucide-react';
import { Topbar } from './Topbar';
import { CreateCollectionModal } from './CreateCollectionModal';
import {
  Collection, getOrSeedCollections, deleteCollection
} from '@/lib/collections';
import { NotionCollectionRecord } from '@/lib/notion-collections';
import { MediaItem } from '@/lib/demo';
import { getSyncJobs, subscribeSync, dismissSyncJob, SyncJob } from '@/lib/sync-store';

export function CollectionsPage() {
  const [localCollections, setLocalCollections] = useState<Collection[]>([]);
  const [notionCollections, setNotionCollections] = useState<NotionCollectionRecord[]>([]);
  const [notionItems, setNotionItems] = useState<MediaItem[]>([]);
  const [showCreate, setShowCreate] = useState(false);
  const [loading, setLoading] = useState(true);
  const [syncJobs, setSyncJobs] = useState<SyncJob[]>(getSyncJobs());

  async function loadAll() {
    setLoading(true);
    // 1. Load local collections (e.g. MCU)
    const local = getOrSeedCollections();
    setLocalCollections(local);

    // 2. Load Notion collections from /api/collections
    try {
      const res = await fetch('/api/collections', { cache: 'no-store' });
      if (res.ok) {
        const j = await res.json();
        if (j.collections) setNotionCollections(j.collections);
      }
    } catch {}

    // 3. Load Notion Movie Tracker items
    try {
      const r = await fetch('/api/notion/items', { cache: 'no-store' });
      const j = await r.json();
      if (j.items) setNotionItems(j.items);
    } catch {}

    setLoading(false);
  }

  useEffect(() => {
    loadAll();
  }, []);

  // Track background Notion syncs; refresh the list whenever one finishes.
  useEffect(() => {
    let prevDone = getSyncJobs().filter((j) => j.status === 'done').length;
    return subscribeSync(() => {
      const jobs = getSyncJobs();
      setSyncJobs(jobs);
      const done = jobs.filter((j) => j.status === 'done').length;
      if (done > prevDone) loadAll();
      prevDone = done;
    });
  }, []);

  // Warn before closing the tab while a sync is still running.
  useEffect(() => {
    if (!syncJobs.some((j) => j.status === 'syncing')) return;
    const h = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ''; };
    window.addEventListener('beforeunload', h);
    return () => window.removeEventListener('beforeunload', h);
  }, [syncJobs]);

  const notionLookup = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const item of notionItems) {
      map.set(item.name.trim().toLowerCase(), item);
    }
    return map;
  }, [notionItems]);

  function handleDelete(id: string, e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (confirm('Are you sure you want to remove this collection from local view?')) {
      deleteCollection(id);
      loadAll();
    }
  }

  // Combine collections: Notion collections (source of truth) + local collections (MCU)
  const combinedList = useMemo(() => {
    const list: Array<{
      id: string;
      name: string;
      description?: string;
      poster?: string | null;
      backdrop?: string | null;
      type: 'tv_series' | 'franchise';
      isNotion: boolean;
      totalCount: number;
      watchedCount: number;
      pct: number;
      badgeText: string;
    }> = [];

    // Add Notion TV Collections
    for (const nc of notionCollections) {
      list.push({
        id: nc.id,
        name: nc.name,
        description: nc.overview,
        poster: nc.poster,
        backdrop: nc.backdrop,
        type: 'tv_series',
        isNotion: true,
        totalCount: nc.totalEpisodes || 0,
        watchedCount: 0,
        pct: 0,
        badgeText: nc.totalSeasons ? `${nc.totalSeasons} seasons` : 'TV Series',
      });
    }

    // Add Local Collections (e.g. MCU or fallback) if not already represented by TMDB ID
    for (const lc of localCollections) {
      const isTv = lc.type === 'tv_series';
      const alreadyInNotion = isTv && lc.tmdbSeriesId && notionCollections.some((nc) => nc.tmdbId === lc.tmdbSeriesId);
      if (alreadyInNotion) continue;

      let totalCount = 0;
      let watchedCount = 0;

      if (isTv) {
        const watchedMap = lc.watchedEpisodes || {};
        totalCount = lc.seriesData?.numberOfEpisodes || 62;
        watchedCount = Object.values(watchedMap).filter(Boolean).length;
      } else {
        totalCount = lc.items.length;
        watchedCount = lc.items.filter((item) => {
          const match = notionLookup.get(item.title.trim().toLowerCase());
          return match?.status === 'Watched';
        }).length;
      }

      const pct = totalCount > 0 ? Math.round((watchedCount / totalCount) * 100) : 0;

      list.push({
        id: lc.id,
        name: lc.name,
        description: lc.description,
        poster: lc.posterPath,
        backdrop: lc.backdropPath,
        type: isTv ? 'tv_series' : 'franchise',
        isNotion: false,
        totalCount,
        watchedCount,
        pct,
        badgeText: isTv ? 'TV Series' : `${totalCount} titles`,
      });
    }

    return list;
  }, [notionCollections, localCollections, notionLookup]);

  return (
    <div className="dashboard-container">
      <Topbar
        title="Collections"
        subtitle="Curated universes, TV series marathons, and thematic franchises."
        onAdd={() => setShowCreate(true)}
      />

      {loading && combinedList.length === 0 && (
        <div className="search-state" style={{ minHeight: 200 }}>
          <Loader2 size={24} className="spin text-accent" />
          <span>Loading collections...</span>
        </div>
      )}

      <div className="collections-grid">
        {syncJobs
          .filter((j) => !notionCollections.some((nc) => nc.tmdbId === j.tmdbId && j.status === 'done'))
          .map((j) => {
            const img = j.backdrop || j.poster;
            return (
              <div key={j.key} className="collection-card sync-pending-card">
                <div className="collection-poster-wrap">
                  {img ? (
                    <img src={img.startsWith('http') ? img : `https://image.tmdb.org/t/p/w500${img}`} alt={j.name} />
                  ) : (
                    <div className="collection-fallback-poster"><Tv size={36} strokeWidth={1.5} /></div>
                  )}
                  <div className="collection-overlay">
                    <div className="collection-item-count">
                      <Tv size={11} style={{ marginRight: 4 }} /> TV Series
                    </div>
                    {j.status === 'error' && (
                      <button type="button" className="collection-del-btn" onClick={() => dismissSyncJob(j.key)} aria-label="Dismiss">
                        <X size={13} />
                      </button>
                    )}
                  </div>
                </div>
                <div className="collection-card-body">
                  <div className="collection-card-header">
                    <h3 className="collection-card-title">{j.name}</h3>
                    <span className="col-notion-badge">
                      {j.status === 'error' ? <AlertCircle size={10} /> : <Loader2 size={10} className={j.status === 'syncing' ? 'spin' : ''} />}
                      {j.status === 'syncing' ? ' Syncing' : j.status === 'done' ? ' Synced' : ' Failed'}
                    </span>
                  </div>
                  <p className="collection-card-desc">{j.message}</p>
                  {j.status === 'syncing' && <div className="collection-progress-bar-wrap sync-indeterminate"><div className="collection-progress-fill" /></div>}
                </div>
              </div>
            );
          })}
        {combinedList.map((col) => {
          const imageSrc = col.backdrop || col.poster;
          const isTv = col.type === 'tv_series';

          return (
            <Link
              href={`/collections/${col.id}`}
              key={col.id}
              className="collection-card"
            >
              <div className="collection-poster-wrap">
                {imageSrc ? (
                  <img
                    src={imageSrc.startsWith('http') ? imageSrc : `https://image.tmdb.org/t/p/w500${imageSrc}`}
                    alt={col.name}
                    loading="lazy"
                  />
                ) : (
                  <div className="collection-fallback-poster">
                    {isTv ? <Tv size={36} strokeWidth={1.5} /> : <Layers size={36} strokeWidth={1.5} />}
                  </div>
                )}
                <div className="collection-overlay">
                  <div className="collection-item-count">
                    {isTv ? <Tv size={11} style={{ marginRight: 4 }} /> : <Layers size={11} style={{ marginRight: 4 }} />}
                    {col.badgeText}
                  </div>
                  {!col.isNotion && col.id !== 'mcu' && (
                    <button
                      type="button"
                      className="collection-del-btn"
                      onClick={(e) => handleDelete(col.id, e)}
                      title="Delete Collection"
                      aria-label="Delete collection"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
              </div>

              <div className="collection-card-body">
                <div className="collection-card-header">
                  <h3 className="collection-card-title">{col.name}</h3>
                  {col.isNotion && (
                    <span className="col-notion-badge">
                      <Sparkles size={10} /> Notion
                    </span>
                  )}
                  {!col.isNotion && (
                    <span className="collection-pct">{col.pct}%</span>
                  )}
                </div>

                {col.description && (
                  <p className="collection-card-desc">{col.description}</p>
                )}

                {!col.isNotion && (
                  <div className="collection-progress-bar-wrap">
                    <div
                      className="collection-progress-fill"
                      style={{ width: `${col.pct}%` }}
                    />
                  </div>
                )}

                <div className="collection-footer-meta">
                  <span className="collection-watched-stat">
                    <CheckCircle2 size={12} className={col.watchedCount > 0 ? 'text-accent' : 'text-muted'} />
                    {col.isNotion
                      ? `${col.totalCount} episodes in Notion`
                      : `${col.watchedCount} of ${col.totalCount} watched`
                    }
                  </span>
                  <span className="collection-view-link">
                    Open <ArrowRight size={12} />
                  </span>
                </div>
              </div>
            </Link>
          );
        })}

        {/* Create Collection Card */}
        <button
          type="button"
          className="collection-card create-collection-card"
          onClick={() => setShowCreate(true)}
        >
          <div className="create-card-icon">
            <Plus size={28} />
          </div>
          <div className="create-card-title">Create Collection</div>
          <p className="create-card-sub">
            Search TMDB for any TV series, franchise, or universe
          </p>
        </button>
      </div>

      {showCreate && (
        <CreateCollectionModal
          onClose={() => setShowCreate(false)}
          onCreated={() => {
            setShowCreate(false);
            loadAll();
          }}
        />
      )}
    </div>
  );
}
