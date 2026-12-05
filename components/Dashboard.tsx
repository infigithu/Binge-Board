'use client';
import {useEffect, useMemo, useState} from 'react';
import Link from 'next/link';
import {
  Search,
  Plus,
  RefreshCw,
  Film,
  Tv,
  CheckCircle2,
  Bookmark,
  Star,
  Clock,
  ArrowRight,
  TrendingUp,
  Sparkles,
  AlertCircle,
  X
} from 'lucide-react';
import {MediaCard} from './MediaCard';
import {AddModal} from './AddModal';
import {MediaItem} from '@/lib/demo';

function getGreeting(name: string = ''): string {
  const hour = new Date().getHours();
  const who = name ? `, ${name}` : '';
  if (hour >= 5 && hour < 12) return `Good morning${who}`;
  if (hour >= 12 && hour < 17) return `Good afternoon${who}`;
  if (hour >= 17 && hour < 22) return `Good evening${who}`;
  return `Good night${who}`;
}

export function Dashboard() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  async function loadData() {
    setError(null);
    try {
      const r = await fetch('/api/notion/items', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok || j.error) {
        throw new Error(j.error || 'Failed to load library from Notion');
      }
      setItems(j.items || []);
    } catch (e: any) {
      setError(e.message || 'Could not connect to Notion');
      setItems([]);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    loadData();
    const t = setInterval(loadData, 60000);
    return () => clearInterval(t);
  }, []);

  function handleRefresh() {
    setIsRefreshing(true);
    loadData();
  }

  // Derived Statistics
  const stats = useMemo(() => {
    const movies = items.filter((x) => x.type === 'Movie').length;
    const series = items.filter(
      (x) => x.type === 'Web-Series' || x.type === 'Series' || x.type === 'Anime'
    ).length;
    const watched = items.filter((x) => x.status === 'Watched').length;
    const wantToWatch = items.filter(
      (x) => x.status === 'Want-to-watch' || x.status === 'Want to watch'
    ).length;
    
    const ratedItems = items.filter((x) => typeof x.rating === 'number' && x.rating > 0);
    const avgRating = ratedItems.length > 0
      ? (ratedItems.reduce((acc, x) => acc + (x.rating || 0), 0) / ratedItems.length).toFixed(1)
      : null;

    return {
      total: items.length,
      movies,
      series,
      watched,
      wantToWatch,
      avgRating,
      ratedCount: ratedItems.length
    };
  }, [items]);

  // Section 1: Continue Watching (Active / In Progress)
  const continueWatching = useMemo(() => {
    return items.filter(
      (x) => x.status === 'Watching' || x.status === 'In progress'
    );
  }, [items]);

  // Section 2: Watchlist (Want to Watch)
  const watchlist = useMemo(() => {
    return items
      .filter((x) => x.status === 'Want-to-watch' || x.status === 'Want to watch')
      .slice(0, 8);
  }, [items]);

  // Section 3: Recently Watched (Sorted by dateWatched or editedAt)
  const recentlyWatched = useMemo(() => {
    return items
      .filter((x) => x.status === 'Watched')
      .sort((a, b) => {
        const dateA = a.dateWatched || a.editedAt || '';
        const dateB = b.dateWatched || b.editedAt || '';
        return String(dateB).localeCompare(String(dateA));
      })
      .slice(0, 6);
  }, [items]);

  // Section 4: Top Rated (Watched / Rated titles sorted descending)
  const topRated = useMemo(() => {
    return items
      .filter((x) => typeof x.rating === 'number' && x.rating >= 4)
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 6);
  }, [items]);

  // Section 5: Genre Breakdown
  const genreStats = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const item of items) {
      if (item.genres && Array.isArray(item.genres)) {
        for (const g of item.genres) {
          const clean = g.trim();
          if (clean) counts[clean] = (counts[clean] || 0) + 1;
        }
      }
    }
    return Object.entries(counts)
      .map(([genre, count]) => ({ genre, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [items]);

  // Section 6: Global Client-side Search Filter
  const filteredSearchResults = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return [];
    return items.filter((x) => {
      const matchName = (x.name || '').toLowerCase().includes(q);
      const matchType = (x.type || '').toLowerCase().includes(q);
      const matchStatus = (x.status || '').toLowerCase().includes(q);
      const matchGenre = (x.genres || []).some((g) => g.toLowerCase().includes(q));
      return matchName || matchType || matchStatus || matchGenre;
    });
  }, [items, searchQuery]);

  const greeting = getGreeting(process.env.NEXT_PUBLIC_USER_NAME);

  return (
    <div className="dashboard-container">
      {/* 1. Header with greeting and global search */}
      <header className="dash-header">
        <div className="dash-header-title-area">
          <div className="dash-eyebrow">PERSONAL ENTERTAINMENT DASHBOARD</div>
          <h1 className="dash-greeting">{greeting}</h1>
          <p className="dash-subtitle">Your entertainment, at a glance.</p>
        </div>

        <div className="dash-header-actions">
          <div className="dash-search-box">
            <Search size={16} className="dash-search-icon" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search library by title, genre, type…"
            />
            {searchQuery && (
              <button
                type="button"
                className="dash-search-clear"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <button
            type="button"
            className="btn primary dash-add-btn"
            onClick={() => setShowAdd(true)}
          >
            <Plus size={16} /> Add
          </button>

          <button
            type="button"
            className="btn dash-refresh-btn"
            onClick={handleRefresh}
            title="Refresh from Notion"
            disabled={isRefreshing}
          >
            <RefreshCw size={15} className={isRefreshing ? 'spin' : ''} />
          </button>
        </div>
      </header>

      {/* Error state */}
      {error && (
        <div className="dash-error-banner">
          <AlertCircle size={18} />
          <div className="dash-error-msg">
            <strong>Error connecting to Notion:</strong> {error}
          </div>
          <button type="button" className="btn" onClick={handleRefresh}>
            Retry
          </button>
        </div>
      )}

      {/* Global Search Results Mode */}
      {searchQuery.trim().length > 0 ? (
        <section className="dash-section">
          <div className="dash-section-head">
            <div className="dash-section-title-wrap">
              <h2>Search Results for &ldquo;{searchQuery.trim()}&rdquo;</h2>
              <span className="dash-badge-count">{filteredSearchResults.length} found</span>
            </div>
            <button
              type="button"
              className="btn text-btn"
              onClick={() => setSearchQuery('')}
            >
              Clear search
            </button>
          </div>

          {filteredSearchResults.length > 0 ? (
            <div className="dash-cards-grid">
              {filteredSearchResults.map((item) => (
                <MediaCard key={item.id} item={item} onSaved={loadData} />
              ))}
            </div>
          ) : (
            <div className="empty dash-empty-box">
              <p>No titles matched &ldquo;{searchQuery}&rdquo; in your library.</p>
            </div>
          )}
        </section>
      ) : (
        <>
          {/* Quick Navigation / Category Shortcuts */}
          <div className="dash-quick-links">
            <Link href="/movies" className="quick-chip">
              <Film size={14} /> Movies ({stats.movies})
            </Link>
            <Link href="/series" className="quick-chip">
              <Tv size={14} /> Series ({stats.series})
            </Link>
            <Link href="/watchlist" className="quick-chip">
              <Bookmark size={14} /> Watchlist ({stats.wantToWatch})
            </Link>
            <Link href="/history" className="quick-chip">
              <Clock size={14} /> History ({stats.watched})
            </Link>
            <Link href="/ratings" className="quick-chip">
              <Star size={14} /> Ratings ({stats.ratedCount})
            </Link>
          </div>

          {/* 2. Quick Stats */}
          <div className="dash-stats-grid">
            <div className="dash-stat-card">
              <div className="stat-icon-wrap stat-movie">
                <Film size={18} />
              </div>
              <div className="stat-content">
                <div className="stat-value">{loading ? '—' : stats.movies}</div>
                <div className="stat-label">Movies</div>
              </div>
            </div>

            <div className="dash-stat-card">
              <div className="stat-icon-wrap stat-series">
                <Tv size={18} />
              </div>
              <div className="stat-content">
                <div className="stat-value">{loading ? '—' : stats.series}</div>
                <div className="stat-label">Series</div>
              </div>
            </div>

            <div className="dash-stat-card">
              <div className="stat-icon-wrap stat-watched">
                <CheckCircle2 size={18} />
              </div>
              <div className="stat-content">
                <div className="stat-value">{loading ? '—' : stats.watched}</div>
                <div className="stat-label">Watched</div>
              </div>
            </div>

            <div className="dash-stat-card">
              <div className="stat-icon-wrap stat-watchlist">
                <Bookmark size={18} />
              </div>
              <div className="stat-content">
                <div className="stat-value">{loading ? '—' : stats.wantToWatch}</div>
                <div className="stat-label">Want to Watch</div>
              </div>
            </div>

            <div className="dash-stat-card">
              <div className="stat-icon-wrap stat-rating">
                <Star size={18} />
              </div>
              <div className="stat-content">
                <div className="stat-value">
                  {loading ? '—' : (stats.avgRating ? `${stats.avgRating} ★` : 'Unrated')}
                </div>
                <div className="stat-label">Average Rating</div>
              </div>
            </div>
          </div>

          {/* Loading Skeletons */}
          {loading && (
            <div className="dash-section">
              <div className="dash-skeleton-grid">
                {[1, 2, 3, 4, 5].map((i) => (
                  <div key={i} className="dash-skeleton-card" />
                ))}
              </div>
            </div>
          )}

          {!loading && (
            <>
              {/* 3. Continue Watching */}
              <section className="dash-section">
                <div className="dash-section-head">
                  <div className="dash-section-title-wrap">
                    <div className="section-pulse-dot" />
                    <h2>Continue Watching</h2>
                  </div>
                  {continueWatching.length > 0 && (
                    <Link href="/watchlist" className="dash-section-link">
                      View all <ArrowRight size={13} />
                    </Link>
                  )}
                </div>

                {continueWatching.length > 0 ? (
                  <div className="dash-cards-grid">
                    {continueWatching.map((item) => (
                      <MediaCard key={item.id} item={item} onSaved={loadData} />
                    ))}
                  </div>
                ) : (
                  <div className="dash-empty-card">
                    <div className="empty-title">Nothing in progress</div>
                    <p className="empty-sub">
                      Start something from your watchlist to track your active binge.
                    </p>
                    <Link href="/watchlist" className="btn" style={{marginTop: 10, fontSize: 12}}>
                      Browse Watchlist
                    </Link>
                  </div>
                )}
              </section>

              {/* 4. Watchlist */}
              <section className="dash-section">
                <div className="dash-section-head">
                  <div className="dash-section-title-wrap">
                    <h2>Watchlist</h2>
                    <span className="dash-badge-count">{stats.wantToWatch}</span>
                  </div>
                  <Link href="/watchlist" className="dash-section-link">
                    View all ({stats.wantToWatch}) <ArrowRight size={13} />
                  </Link>
                </div>

                {watchlist.length > 0 ? (
                  <div className="dash-cards-grid">
                    {watchlist.map((item) => (
                      <MediaCard key={item.id} item={item} onSaved={loadData} />
                    ))}
                  </div>
                ) : (
                  <div className="empty dash-empty-box">
                    <Bookmark size={24} strokeWidth={1.5} className="muted" />
                    <p>Your watchlist is empty.</p>
                    <button
                      type="button"
                      className="btn primary"
                      style={{fontSize: 12, marginTop: 8}}
                      onClick={() => setShowAdd(true)}
                    >
                      <Plus size={14} /> Add Movie or Series
                    </button>
                  </div>
                )}
              </section>

              {/* Grid with Recently Watched and Genre Overview / Top Rated */}
              <div className="dash-two-col-layout">
                {/* 5. Recently Watched */}
                <section className="dash-section">
                  <div className="dash-section-head">
                    <div className="dash-section-title-wrap">
                      <h2>Recently Watched</h2>
                    </div>
                    <Link href="/history" className="dash-section-link">
                      History <ArrowRight size={13} />
                    </Link>
                  </div>

                  {recentlyWatched.length > 0 ? (
                    <div className="dash-cards-compact-grid">
                      {recentlyWatched.map((item) => (
                        <MediaCard key={item.id} item={item} onSaved={loadData} compact />
                      ))}
                    </div>
                  ) : (
                    <div className="empty dash-empty-box">
                      <p>No watched titles logged yet.</p>
                    </div>
                  )}
                </section>

                {/* Right Column: Top Rated & Genre Overview */}
                <div className="dash-sidebar-column">
                  {/* 6. Top Rated */}
                  <section className="dash-section">
                    <div className="dash-section-head">
                      <div className="dash-section-title-wrap">
                        <h2>Top Rated</h2>
                      </div>
                      <Link href="/ratings" className="dash-section-link">
                        All <ArrowRight size={13} />
                      </Link>
                    </div>

                    {topRated.length > 0 ? (
                      <div className="dash-top-rated-list">
                        {topRated.map((item, idx) => (
                          <div key={item.id} className="top-rated-row">
                            <span className="rank-num">#{idx + 1}</span>
                            <div className="top-rated-info">
                              <div className="top-rated-name">{item.name}</div>
                              <div className="top-rated-type">{item.type || 'Movie'}</div>
                            </div>
                            <div className="top-rated-stars">
                              <Star size={13} fill="currentColor" /> {item.rating}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="empty dash-empty-box" style={{padding: 24}}>
                        <p>No 4★ or 5★ titles rated yet.</p>
                      </div>
                    )}
                  </section>

                  {/* 7. Genre Overview */}
                  <section className="dash-section">
                    <div className="dash-section-head">
                      <div className="dash-section-title-wrap">
                        <h2>Genres Breakdown</h2>
                      </div>
                    </div>

                    {genreStats.length > 0 ? (
                      <div className="genre-breakdown-card">
                        {genreStats.map(({ genre, count }) => {
                          const maxCount = genreStats[0]?.count || 1;
                          const pct = Math.round((count / maxCount) * 100);
                          return (
                            <div key={genre} className="genre-stat-row">
                              <div className="genre-row-header">
                                <span className="genre-row-name">{genre}</span>
                                <span className="genre-row-count">{count}</span>
                              </div>
                              <div className="genre-progress-track">
                                <div
                                  className="genre-progress-bar"
                                  style={{ width: `${pct}%` }}
                                />
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <div className="empty dash-empty-box" style={{padding: 24}}>
                        <p>No genres detected in library.</p>
                      </div>
                    )}
                  </section>
                </div>
              </div>
            </>
          )}
        </>
      )}

      {showAdd && (
        <AddModal
          onClose={() => setShowAdd(false)}
          onCreated={loadData}
        />
      )}
    </div>
  );
}

