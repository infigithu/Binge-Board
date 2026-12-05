'use client';
import { useEffect, useState } from 'react';
import {
  X, Star, Calendar, Pencil, Trash2, CheckCircle2, Bookmark, BookmarkCheck,
  Film, Tv, Clock, ExternalLink, Loader2, Sparkles
} from 'lucide-react';
import { MediaItem } from '@/lib/demo';
import { EditModal } from './EditModal';

export function MediaDetailModal({
  item,
  onClose,
  onSaved,
}: {
  item: MediaItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [showEdit, setShowEdit] = useState(false);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const [tmdbData, setTmdbData] = useState<{
    overview?: string;
    backdropPath?: string | null;
    voteAverage?: number;
    releaseDate?: string;
  } | null>(null);
  const [loadingTmdb, setLoadingTmdb] = useState(false);

  // Fetch TMDB backdrop and overview if available
  useEffect(() => {
    let active = true;
    async function fetchTmdbDetails() {
      setLoadingTmdb(true);
      try {
        const query = item.name.trim();
        const res = await fetch(`/api/tmdb/search?q=${encodeURIComponent(query)}`);
        if (res.ok) {
          const json = await res.json();
          const matches = json.results || [];
          // Find matching title
          const match = matches.find((m: any) =>
            (m.title || m.name || '').toLowerCase() === query.toLowerCase()
          ) || matches[0];

          if (match && active) {
            setTmdbData({
              overview: match.overview || undefined,
              backdropPath: match.backdrop_path ? `https://image.tmdb.org/t/p/w1280${match.backdrop_path}` : null,
              voteAverage: match.vote_average || undefined,
              releaseDate: match.release_date || match.first_air_date || undefined,
            });
          }
        }
      } catch {} finally {
        if (active) setLoadingTmdb(false);
      }
    }

    fetchTmdbDetails();
    return () => { active = false; };
  }, [item.name]);

  // One-click Toggle Watched State in Notion
  async function handleToggleWatched() {
    setBusy(true);
    setErr('');
    const isCurrentlyWatched = item.status === 'Watched';
    const newStatus = isCurrentlyWatched ? 'Want-to-watch' : 'Watched';
    const newDate = isCurrentlyWatched ? null : new Date().toISOString().split('T')[0];

    try {
      const r = await fetch('/api/notion/items', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          changes: {
            status: newStatus,
            dateWatched: newDate,
          },
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Failed to update status');
      onSaved();
      onClose();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  // One-click Toggle Watchlist State in Notion
  async function handleToggleWatchlist() {
    setBusy(true);
    setErr('');
    const isWant = item.status === 'Want-to-watch' || item.status === 'Want to watch';
    const newStatus = isWant ? 'Dropped' : 'Want-to-watch';

    try {
      const r = await fetch('/api/notion/items', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          changes: {
            status: newStatus,
          },
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Failed to update watchlist');
      onSaved();
      onClose();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  // Delete / Archive Item in Notion
  async function handleDelete() {
    if (!confirm(`Are you sure you want to delete "${item.name}" from your Notion Tracker?`)) {
      return;
    }
    setBusy(true);
    setErr('');
    try {
      const r = await fetch('/api/notion/items', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: item.id }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Failed to delete');
      onSaved();
      onClose();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  const isWatched = item.status === 'Watched';
  const isWantToWatch = item.status === 'Want-to-watch' || item.status === 'Want to watch';
  const isWatching = item.status === 'Watching' || item.status === 'In progress';

  const formattedDate = item.dateWatched ? new Date(item.dateWatched).toLocaleDateString('en-US', {
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  }) : null;

  const backdropUrl = tmdbData?.backdropPath || item.cover;

  return (
    <>
      <div className="modal-backdrop" onMouseDown={(e) => e.currentTarget === e.target && !busy && onClose()}>
        <div className="modal media-detail-modal">
          {/* Backdrop Header */}
          <div className="media-detail-backdrop-wrap">
            {backdropUrl && (
              <div
                className="media-detail-backdrop-img"
                style={{ backgroundImage: `url(${backdropUrl})` }}
              />
            )}
            <div className="media-detail-backdrop-gradient" />
            <button
              type="button"
              className="icon-btn media-detail-close-btn"
              onClick={onClose}
              aria-label="Close"
            >
              <X size={17} />
            </button>
          </div>

          {/* Modal Content */}
          <div className="media-detail-content">
            <div className="media-detail-main-row">
              {/* Poster Column */}
              <div className="media-detail-poster-col">
                {item.cover ? (
                  <img
                    src={item.cover}
                    alt={item.name}
                    className="media-detail-poster"
                  />
                ) : (
                  <div className="media-detail-poster fallback">
                    {item.type?.toLowerCase().includes('series') ? <Tv size={36} /> : <Film size={36} />}
                  </div>
                )}
              </div>

              {/* Info Column */}
              <div className="media-detail-info-col">
                <div className="media-detail-eyebrow">
                  <span className="media-detail-type">{item.type || 'Movie'}</span>
                  {tmdbData?.releaseDate && (
                    <span className="media-detail-year">{tmdbData.releaseDate.slice(0, 4)}</span>
                  )}
                  {tmdbData?.voteAverage && (
                    <span className="media-detail-tmdb-rating">
                      <Star size={11} fill="currentColor" /> {tmdbData.voteAverage.toFixed(1)} TMDB
                    </span>
                  )}
                </div>

                <h2 className="media-detail-title">{item.name}</h2>

                {/* Genres */}
                {item.genres && item.genres.length > 0 && (
                  <div className="media-detail-genres-row">
                    {item.genres.map((g) => (
                      <span key={g} className="media-detail-genre-pill">{g}</span>
                    ))}
                  </div>
                )}

                {/* Status & Rating Grid */}
                <div className="media-detail-meta-grid">
                  <div className="meta-box">
                    <span className="meta-label">Status</span>
                    <span className={`status-pill ${item.status?.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}>
                      {item.status || 'Untracked'}
                    </span>
                  </div>

                  <div className="meta-box">
                    <span className="meta-label">My Rating</span>
                    <span className="rating-stars-val">
                      {item.rating ? (
                        <>
                          <span className="text-accent">{item.rating} ★</span>
                          <span className="stars-mini">
                            {Array.from({ length: 5 }).map((_, i) => (
                              <Star
                                key={i}
                                size={11}
                                className={i < item.rating! ? 'star-filled' : 'star-empty'}
                                fill={i < item.rating! ? 'currentColor' : 'none'}
                              />
                            ))}
                          </span>
                        </>
                      ) : (
                        <span className="text-muted">Unrated</span>
                      )}
                    </span>
                  </div>

                  {formattedDate && (
                    <div className="meta-box">
                      <span className="meta-label">Date Watched</span>
                      <span className="date-val">
                        <Calendar size={12} /> {formattedDate}
                      </span>
                    </div>
                  )}
                </div>

                {/* Overview / Synopsis */}
                <div className="media-detail-overview-section">
                  <span className="overview-heading">Synopsis</span>
                  <p className="overview-body">
                    {tmdbData?.overview || 'No synopsis available for this title.'}
                  </p>
                </div>
              </div>
            </div>

            {err && (
              <div className="error-banner" style={{ marginTop: 16 }}>
                {err}
              </div>
            )}

            {/* Action Buttons Toolbar */}
            <div className="media-detail-actions-bar">
              <div className="actions-left">
                <button
                  type="button"
                  className={`btn ${isWatched ? 'btn-active-watched' : 'primary'}`}
                  onClick={handleToggleWatched}
                  disabled={busy}
                >
                  <CheckCircle2 size={15} />
                  {isWatched ? 'Mark Unwatched' : 'Mark as Watched'}
                </button>

                <button
                  type="button"
                  className={`btn ${isWantToWatch ? 'btn-active-watchlist' : ''}`}
                  onClick={handleToggleWatchlist}
                  disabled={busy}
                >
                  {isWantToWatch ? <BookmarkCheck size={15} /> : <Bookmark size={15} />}
                  {isWantToWatch ? 'In Watchlist' : 'Add to Watchlist'}
                </button>

                <button
                  type="button"
                  className="btn"
                  onClick={() => setShowEdit(true)}
                  disabled={busy}
                >
                  <Pencil size={14} /> Edit
                </button>
              </div>

              <div className="actions-right">
                <button
                  type="button"
                  className="btn btn-danger-action"
                  onClick={handleDelete}
                  disabled={busy}
                  title="Delete from Notion"
                >
                  <Trash2 size={14} /> Delete
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {showEdit && (
        <EditModal
          item={item}
          onClose={() => setShowEdit(false)}
          onSaved={() => {
            setShowEdit(false);
            onSaved();
            onClose();
          }}
        />
      )}
    </>
  );
}
