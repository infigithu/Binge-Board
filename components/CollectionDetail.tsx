'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft, CheckCircle2, Circle, Star, Film, Tv, Plus, Check, Clock,
  Layers, Calendar, ChevronDown, ChevronUp, Loader2, Sparkles, AlertCircle
} from 'lucide-react';
import {
  Collection, CollectionItem, getCollectionById
} from '@/lib/collections';
import { NotionCollectionRecord, NotionEpisodeRecord } from '@/lib/notion-collections';
import { MediaItem } from '@/lib/demo';
import { AddModal } from './AddModal';
import { EditModal } from './EditModal';

export function CollectionDetail({ id }: { id: string }) {
  const router = useRouter();

  // State for Notion-backed TV Collections (Source of Truth)
  const [notionCol, setNotionCol] = useState<NotionCollectionRecord | null>(null);
  const [notionEpisodes, setNotionEpisodes] = useState<NotionEpisodeRecord[]>([]);
  const [loadingNotion, setLoadingNotion] = useState(true);
  const [notionError, setNotionError] = useState<string | null>(null);

  // State for Franchise Collections (e.g. MCU matched against Movie Tracker)
  const [localCol, setLocalCol] = useState<Collection | null>(null);
  const [notionTrackerItems, setNotionTrackerItems] = useState<MediaItem[]>([]);

  // Expanded seasons state (accordion)
  const [expandedSeasons, setExpandedSeasons] = useState<Record<number, boolean>>({});

  // Quick edit / add modal states for franchise items
  const [editItem, setEditItem] = useState<MediaItem | null>(null);
  const [showAdd, setShowAdd] = useState(false);

  // Load Notion Collection & Episodes (Source of Truth)
  async function loadNotionCollectionData() {
    setLoadingNotion(true);
    setNotionError(null);
    try {
      const res = await fetch(`/api/collections?id=${id}`, { cache: 'no-store' });
      if (res.ok) {
        const data = await res.json();
        if (data.collection) {
          setNotionCol(data.collection);
          setNotionEpisodes(data.episodes || []);
          return;
        }
      }
    } catch (e: any) {
      setNotionError(e.message);
    } finally {
      setLoadingNotion(false);
    }

    // Fallback: check if it's a local/franchise collection (e.g. MCU)
    const local = getCollectionById(id);
    if (local) {
      setLocalCol(local);
      try {
        const r = await fetch('/api/notion/items', { cache: 'no-store' });
        const j = await r.json();
        if (j.items) setNotionTrackerItems(j.items);
      } catch {}
    } else {
      router.push('/collections');
    }
  }

  useEffect(() => {
    loadNotionCollectionData();
  }, [id]);

  // Group Notion Episodes by Season Number
  const seasonGroups = useMemo(() => {
    if (!notionEpisodes || notionEpisodes.length === 0) return [];
    const map = new Map<number, NotionEpisodeRecord[]>();

    for (const ep of notionEpisodes) {
      const sNum = ep.seasonNumber ?? 1;
      if (!map.has(sNum)) map.set(sNum, []);
      map.get(sNum)!.push(ep);
    }

    // Sort seasons by seasonNumber ascending
    const sorted = Array.from(map.entries()).sort(([a], [b]) => a - b);

    // Sort episodes inside each season by episodeNumber ascending
    return sorted.map(([seasonNumber, episodes]) => ({
      seasonNumber,
      name: seasonNumber === 0 ? 'Specials' : `Season ${seasonNumber}`,
      episodes: episodes.sort((a, b) => (a.episodeNumber ?? 0) - (b.episodeNumber ?? 0)),
    }));
  }, [notionEpisodes]);

  // Set default expanded season when loaded
  useEffect(() => {
    if (seasonGroups.length > 0) {
      const initExpanded: Record<number, boolean> = {};
      seasonGroups.forEach((g, idx) => {
        initExpanded[g.seasonNumber] = idx === 0; // expand first season by default
      });
      setExpandedSeasons(initExpanded);
    }
  }, [seasonGroups.length]);

  // Optimistic Episode Toggle
  async function handleToggleEpisode(ep: NotionEpisodeRecord) {
    const isCurrentlyWatched = ep.status === 'Watched';
    const newStatus = isCurrentlyWatched ? 'Unwatched' : 'Watched';
    const newWatchedDate = newStatus === 'Watched' ? new Date().toISOString().split('T')[0] : null;

    // 1. Optimistic UI update
    setNotionEpisodes((prev) =>
      prev.map((e) =>
        e.id === ep.id
          ? { ...e, status: newStatus, watchedDate: newWatchedDate }
          : e
      )
    );

    // 2. Call Two-Way Watch Toggle API
    try {
      const res = await fetch('/api/episodes/toggle', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          episodeId: ep.id,
          status: newStatus,
          watchedDate: newWatchedDate,
        }),
      });

      if (!res.ok) {
        throw new Error('Failed to update status in Notion');
      }
    } catch (err) {
      // Revert optimistic update on error
      setNotionEpisodes((prev) =>
        prev.map((e) =>
          e.id === ep.id
            ? { ...e, status: ep.status, watchedDate: ep.watchedDate }
            : e
        )
      );
      alert('Could not save watch state to Notion. Please check your connection.');
    }
  }

  // Bulk Season Toggle
  async function handleToggleSeason(seasonNumber: number, episodes: NotionEpisodeRecord[], e: React.MouseEvent) {
    e.stopPropagation();
    const allWatched = episodes.every((ep) => ep.status === 'Watched');
    const newStatus = allWatched ? 'Unwatched' : 'Watched';
    const newWatchedDate = newStatus === 'Watched' ? new Date().toISOString().split('T')[0] : null;

    // Optimistically update all episodes in this season
    setNotionEpisodes((prev) =>
      prev.map((e) =>
        e.seasonNumber === seasonNumber
          ? { ...e, status: newStatus, watchedDate: newWatchedDate }
          : e
      )
    );

    // Update each episode in Notion sequentially
    for (const ep of episodes) {
      if (ep.status !== newStatus) {
        try {
          await fetch('/api/episodes/toggle', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              episodeId: ep.id,
              status: newStatus,
              watchedDate: newWatchedDate,
            }),
          });
        } catch {}
      }
    }
  }

  function toggleSeasonExpanded(seasonNumber: number) {
    setExpandedSeasons((prev) => ({
      ...prev,
      [seasonNumber]: !prev[seasonNumber],
    }));
  }

  // Calculate Total Notion TV Series Stats
  const totalEpisodesCount = notionEpisodes.length;
  const watchedEpisodesCount = notionEpisodes.filter((e) => e.status === 'Watched').length;
  const tvProgressPct = totalEpisodesCount > 0
    ? Math.round((watchedEpisodesCount / totalEpisodesCount) * 100)
    : 0;

  // Franchise collection helpers
  const notionTrackerLookup = useMemo(() => {
    const map = new Map<string, MediaItem>();
    for (const item of notionTrackerItems) {
      map.set(item.name.trim().toLowerCase(), item);
    }
    return map;
  }, [notionTrackerItems]);

  const movies = (localCol?.items || []).filter((x) => x.tmdbType === 'movie');
  const series = (localCol?.items || []).filter((x) => x.tmdbType === 'tv');
  const totalFranchiseCount = localCol?.items.length || 0;
  const watchedFranchiseCount = (localCol?.items || []).filter((item) => {
    const match = notionTrackerLookup.get(item.title.trim().toLowerCase());
    return match?.status === 'Watched';
  }).length;
  const franchisePct = totalFranchiseCount > 0
    ? Math.round((watchedFranchiseCount / totalFranchiseCount) * 100)
    : 0;

  if (loadingNotion && !localCol && !notionCol) {
    return (
      <div className="dashboard-container">
        <div className="search-state" style={{ minHeight: 300 }}>
          <Loader2 size={28} className="spin text-accent" />
          <span>Loading collection from Notion...</span>
        </div>
      </div>
    );
  }

  // --- RENDER NOTION TV SERIES COLLECTION (SOURCE OF TRUTH) ---
  if (notionCol) {
    return (
      <div className="dashboard-container">
        {/* Back Link */}
        <div style={{ marginBottom: 20 }}>
          <Link href="/collections" className="dash-section-link" style={{ fontSize: 13 }}>
            <ArrowLeft size={14} /> Back to Collections
          </Link>
        </div>

        {/* Hero Banner (Poster + Backdrop + Title + Overview) */}
        <div className="col-detail-hero">
          {notionCol.backdrop && (
            <div
              className="col-detail-backdrop"
              style={{
                backgroundImage: `url(${notionCol.backdrop})`
              }}
            />
          )}
          <div className="col-detail-hero-content">
            <div className="col-detail-poster-wrap">
              {notionCol.poster ? (
                <img
                  src={notionCol.poster}
                  alt={notionCol.name}
                />
              ) : (
                <div className="col-detail-fallback-poster">
                  <Tv size={40} />
                </div>
              )}
            </div>

            <div className="col-detail-header-info">
              <div className="eyebrow">NOTION TV SERIES COLLECTION</div>
              <h1 className="col-detail-title">{notionCol.name}</h1>
              {notionCol.overview && (
                <p className="col-detail-desc">{notionCol.overview}</p>
              )}

              {/* Progress Summary Bar */}
              <div className="col-detail-stats-bar">
                <div className="col-stat-pill">
                  <strong>{seasonGroups.length}</strong> Seasons
                </div>
                <div className="col-stat-pill">
                  <strong>{totalEpisodesCount}</strong> Episodes
                </div>
                <div className="col-stat-pill text-accent">
                  <strong>{watchedEpisodesCount}</strong> Watched ({tvProgressPct}%)
                </div>
              </div>

              <div className="col-detail-progress-track">
                <div
                  className="col-detail-progress-fill"
                  style={{ width: `${tvProgressPct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Seasons & Episodes List from Notion */}
        <div className="col-tv-structure-section">
          {seasonGroups.length === 0 ? (
            <div className="empty dash-empty-box">
              <p>No episodes found in your Notion Episodes database for this collection.</p>
            </div>
          ) : (
            <div className="col-seasons-container">
              {seasonGroups.map(({ seasonNumber, name, episodes }) => {
                const isExpanded = !!expandedSeasons[seasonNumber];
                const seasonWatchedCount = episodes.filter((e) => e.status === 'Watched').length;
                const seasonTotalCount = episodes.length;
                const seasonPct = seasonTotalCount > 0
                  ? Math.round((seasonWatchedCount / seasonTotalCount) * 100)
                  : 0;
                const allSeasonWatched = seasonTotalCount > 0 && seasonWatchedCount === seasonTotalCount;

                return (
                  <div key={seasonNumber} className="season-accordion-card">
                    {/* Season Accordion Header */}
                    <div
                      className="season-accordion-header"
                      onClick={() => toggleSeasonExpanded(seasonNumber)}
                    >
                      <div className="season-header-left">
                        <span className="season-toggle-arrow">
                          {isExpanded ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
                        </span>
                        <div className="season-title-wrap">
                          <h3 className="season-title">{name}</h3>
                          <span className="season-ep-count">
                            {seasonTotalCount} episode{seasonTotalCount !== 1 ? 's' : ''}
                          </span>
                        </div>
                      </div>

                      <div className="season-header-right">
                        <div className="season-progress-wrap">
                          <span className="season-progress-text">
                            <strong>{seasonWatchedCount}</strong> / {seasonTotalCount} watched
                          </span>
                          <div className="season-mini-bar">
                            <div
                              className="season-mini-fill"
                              style={{ width: `${seasonPct}%` }}
                            />
                          </div>
                        </div>

                        <button
                          type="button"
                          className={`btn season-bulk-toggle-btn ${allSeasonWatched ? 'watched-all' : ''}`}
                          onClick={(e) => handleToggleSeason(seasonNumber, episodes, e)}
                          title={allSeasonWatched ? 'Mark season unwatched' : 'Mark entire season watched'}
                        >
                          {allSeasonWatched ? (
                            <>
                              <CheckCircle2 size={13} /> Completed
                            </>
                          ) : (
                            <>
                              <Check size={13} /> Mark All
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Episodes List */}
                    {isExpanded && (
                      <div className="season-episodes-list">
                        {episodes.map((ep) => {
                          const watched = ep.status === 'Watched';
                          const epNum = ep.episodeNumber ?? 1;
                          const formattedEpNum = epNum < 10 ? `E0${epNum}` : `E${epNum}`;

                          return (
                            <div
                              key={ep.id}
                              className={`episode-row ${watched ? 'episode-watched' : ''}`}
                              onClick={() => handleToggleEpisode(ep)}
                            >
                              {/* Still Image Thumbnail */}
                              <div className="episode-thumbnail-wrap">
                                {ep.stillImage ? (
                                  <img
                                    src={ep.stillImage}
                                    alt=""
                                    loading="lazy"
                                  />
                                ) : (
                                  <div className="episode-no-thumbnail">
                                    <Tv size={16} />
                                  </div>
                                )}
                                <span className="episode-badge">{formattedEpNum}</span>
                              </div>

                              {/* Episode Info */}
                              <div className="episode-info">
                                <div className="episode-title-row">
                                  <span className="episode-name">{ep.episodeName || ep.name}</span>
                                </div>
                                <div className="episode-meta-row">
                                  {ep.airDate && (
                                    <span className="episode-meta-item">
                                      <Calendar size={11} /> {ep.airDate}
                                    </span>
                                  )}
                                  {ep.runtime && (
                                    <span className="episode-meta-item">
                                      <Clock size={11} /> {ep.runtime} min
                                    </span>
                                  )}
                                  {watched && ep.watchedDate && (
                                    <span className="episode-meta-item text-accent">
                                      <Check size={11} /> Watched on {ep.watchedDate}
                                    </span>
                                  )}
                                </div>
                                {ep.overview && (
                                  <p className="episode-overview">{ep.overview}</p>
                                )}
                              </div>

                              {/* Two-Way Watch Toggle Button */}
                              <button
                                type="button"
                                className={`episode-check-btn ${watched ? 'checked' : ''}`}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  handleToggleEpisode(ep);
                                }}
                                aria-label={watched ? 'Mark unwatched' : 'Mark watched'}
                                title={watched ? 'Mark as Unwatched' : 'Mark as Watched'}
                              >
                                {watched ? (
                                  <CheckCircle2 size={22} className="check-icon-active" />
                                ) : (
                                  <Circle size={22} className="check-icon-inactive" />
                                )}
                              </button>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    );
  }

  // --- RENDER LOCAL/FRANCHISE COLLECTION (e.g. MCU) ---
  if (localCol) {
    return (
      <div className="dashboard-container">
        {/* Back Link */}
        <div style={{ marginBottom: 20 }}>
          <Link href="/collections" className="dash-section-link" style={{ fontSize: 13 }}>
            <ArrowLeft size={14} /> Back to Collections
          </Link>
        </div>

        {/* Hero Banner */}
        <div className="col-detail-hero">
          {localCol.backdropPath && (
            <div
              className="col-detail-backdrop"
              style={{
                backgroundImage: `url(https://image.tmdb.org/t/p/w1280${localCol.backdropPath})`
              }}
            />
          )}
          <div className="col-detail-hero-content">
            <div className="col-detail-poster-wrap">
              {localCol.posterPath ? (
                <img
                  src={`https://image.tmdb.org/t/p/w500${localCol.posterPath}`}
                  alt={localCol.name}
                />
              ) : (
                <div className="col-detail-fallback-poster">
                  <Layers size={40} />
                </div>
              )}
            </div>

            <div className="col-detail-header-info">
              <div className="eyebrow">FRANCHISE COLLECTION MARATHON</div>
              <h1 className="col-detail-title">{localCol.name}</h1>
              {localCol.description && (
                <p className="col-detail-desc">{localCol.description}</p>
              )}

              <div className="col-detail-stats-bar">
                <div className="col-stat-pill">
                  <strong>{totalFranchiseCount}</strong> Titles
                </div>
                <div className="col-stat-pill text-accent">
                  <strong>{watchedFranchiseCount}</strong> Watched ({franchisePct}%)
                </div>
              </div>

              <div className="col-detail-progress-track">
                <div
                  className="col-detail-progress-fill"
                  style={{ width: `${franchisePct}%` }}
                />
              </div>
            </div>
          </div>
        </div>

        {/* Movies */}
        {movies.length > 0 && (
          <section className="dash-section">
            <div className="dash-section-head">
              <div className="dash-section-title-wrap">
                <Film size={16} />
                <h2>Movies ({movies.length})</h2>
              </div>
            </div>
            <div className="col-items-list-grid">
              {movies.map((item, idx) => {
                const match = notionTrackerLookup.get(item.title.trim().toLowerCase());
                const isWatched = match?.status === 'Watched';
                const isWatching = match?.status === 'Watching' || match?.status === 'In progress';

                return (
                  <div
                    key={`${item.tmdbId}-${idx}`}
                    className={`col-item-card ${isWatched ? 'item-watched' : isWatching ? 'item-watching' : ''}`}
                    onClick={() => match ? setEditItem(match) : setShowAdd(true)}
                  >
                    <div className="col-item-thumb">
                      {item.posterPath ? (
                        <img src={`https://image.tmdb.org/t/p/w185${item.posterPath}`} alt="" loading="lazy" />
                      ) : (
                        <div className="col-item-no-thumb"><Film size={18} /></div>
                      )}
                      <span className="col-item-order">#{idx + 1}</span>
                    </div>
                    <div className="col-item-info">
                      <div className="col-item-title-row">
                        <span className="col-item-title">{item.title}</span>
                        <span className="col-item-type-badge">Movie</span>
                      </div>
                      <div className="col-item-status-row">
                        {isWatched ? (
                          <span className="status-tag watched"><CheckCircle2 size={11} /> Watched</span>
                        ) : isWatching ? (
                          <span className="status-tag watching"><Clock size={11} /> Watching</span>
                        ) : (
                          <span className="status-tag untracked">Not in Tracker</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {/* Series */}
        {series.length > 0 && (
          <section className="dash-section">
            <div className="dash-section-head">
              <div className="dash-section-title-wrap">
                <Tv size={16} />
                <h2>Series ({series.length})</h2>
              </div>
            </div>
            <div className="col-items-list-grid">
              {series.map((item, idx) => {
                const match = notionTrackerLookup.get(item.title.trim().toLowerCase());
                const isWatched = match?.status === 'Watched';

                return (
                  <div
                    key={`${item.tmdbId}-${idx}`}
                    className={`col-item-card ${isWatched ? 'item-watched' : ''}`}
                    onClick={() => match ? setEditItem(match) : setShowAdd(true)}
                  >
                    <div className="col-item-thumb">
                      {item.posterPath ? (
                        <img src={`https://image.tmdb.org/t/p/w185${item.posterPath}`} alt="" loading="lazy" />
                      ) : (
                        <div className="col-item-no-thumb"><Tv size={18} /></div>
                      )}
                      <span className="col-item-order">#{movies.length + idx + 1}</span>
                    </div>
                    <div className="col-item-info">
                      <div className="col-item-title-row">
                        <span className="col-item-title">{item.title}</span>
                        <span className="col-item-type-badge">Series</span>
                      </div>
                      <div className="col-item-status-row">
                        {isWatched ? (
                          <span className="status-tag watched"><CheckCircle2 size={11} /> Watched</span>
                        ) : (
                          <span className="status-tag untracked">Not in Tracker</span>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
        )}

        {editItem && (
          <EditModal
            item={editItem}
            onClose={() => setEditItem(null)}
            onSaved={() => {
              setEditItem(null);
              loadNotionCollectionData();
            }}
          />
        )}

        {showAdd && (
          <AddModal
            onClose={() => setShowAdd(false)}
            onCreated={() => {
              setShowAdd(false);
              loadNotionCollectionData();
            }}
          />
        )}
      </div>
    );
  }

  return null;
}
