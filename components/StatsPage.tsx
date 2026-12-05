'use client';
import { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Film, Tv, CheckCircle2, Bookmark, Star, Clock, Calendar, BarChart3,
  TrendingUp, ArrowUpRight, Sparkles, RefreshCw, AlertCircle, Award, PieChart
} from 'lucide-react';
import { Topbar } from './Topbar';
import { MediaItem } from '@/lib/demo';
import { MediaDetailModal } from './MediaDetailModal';

export function StatsPage() {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [selectedItem, setSelectedItem] = useState<MediaItem | null>(null);

  async function loadData() {
    setError(null);
    try {
      const res = await fetch('/api/notion/items', { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || data.error) {
        throw new Error(data.error || 'Failed to load tracker data');
      }
      setItems(data.items || []);
    } catch (e: any) {
      setError(e.message);
      setItems([]);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    loadData();
  }, []);

  function handleRefresh() {
    setIsRefreshing(true);
    loadData();
  }

  // --- STATISTICAL COMPUTATIONS ---
  const stats = useMemo(() => {
    const total = items.length;
    const movies = items.filter((x) => x.type === 'Movie');
    const series = items.filter((x) => x.type === 'Web-Series' || x.type === 'Series' || x.type === 'Documentary');

    const watched = items.filter((x) => x.status === 'Watched');
    const watchlist = items.filter((x) => x.status === 'Want-to-watch' || x.status === 'Want to watch');
    const watching = items.filter((x) => x.status === 'Watching' || x.status === 'In progress');
    const dropped = items.filter((x) => x.status === 'Dropped');

    const watchedMovies = movies.filter((x) => x.status === 'Watched');
    const watchedSeries = series.filter((x) => x.status === 'Watched');

    // Rating calculations
    const ratedItems = items.filter((x) => typeof x.rating === 'number' && x.rating > 0);
    const avgRating = ratedItems.length > 0
      ? (ratedItems.reduce((sum, x) => sum + (x.rating || 0), 0) / ratedItems.length).toFixed(1)
      : null;

    // Rating distribution (1 to 5)
    const ratingDist: Record<number, number> = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    for (const it of ratedItems) {
      const r = Math.min(5, Math.max(1, Math.round(it.rating || 0)));
      ratingDist[r] = (ratingDist[r] || 0) + 1;
    }

    // Top rated items (5 stars or 4 stars)
    const topRated = [...ratedItems]
      .sort((a, b) => (b.rating || 0) - (a.rating || 0))
      .slice(0, 6);

    // Genre Breakdown
    const genreCounts: Record<string, number> = {};
    for (const it of items) {
      if (it.genres && Array.isArray(it.genres)) {
        for (const g of it.genres) {
          const name = g.trim();
          if (name) genreCounts[name] = (genreCounts[name] || 0) + 1;
        }
      }
    }
    const genreList = Object.entries(genreCounts)
      .map(([name, count]) => ({
        name,
        count,
        pct: total > 0 ? Math.round((count / total) * 100) : 0,
      }))
      .sort((a, b) => b.count - a.count);

    // Monthly Watching Activity
    const monthCounts: Record<string, { total: number; movies: number; series: number; label: string }> = {};
    for (const it of watched) {
      if (it.dateWatched) {
        const d = new Date(it.dateWatched);
        if (!isNaN(d.getTime())) {
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
          const label = d.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
          if (!monthCounts[key]) {
            monthCounts[key] = { total: 0, movies: 0, series: 0, label };
          }
          monthCounts[key].total++;
          if (it.type === 'Movie') monthCounts[key].movies++;
          else monthCounts[key].series++;
        }
      }
    }

    const monthlyActivity = Object.entries(monthCounts)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-8); // last 8 active months

    const maxMonthlyCount = monthlyActivity.reduce((max, [, data]) => Math.max(max, data.total), 1);

    // Recently Watched
    const recentlyWatched = [...watched]
      .sort((a, b) => {
        const da = a.dateWatched || a.editedAt || '';
        const db = b.dateWatched || b.editedAt || '';
        return String(db).localeCompare(String(da));
      })
      .slice(0, 6);

    // Estimated watch time (~115 min per movie, ~7.5 hours per TV series)
    const estimatedMovieMinutes = watchedMovies.length * 115;
    const estimatedSeriesMinutes = watchedSeries.length * 420;
    const totalMinutes = estimatedMovieMinutes + estimatedSeriesMinutes;
    const totalHours = Math.round(totalMinutes / 60);

    return {
      total,
      moviesCount: movies.length,
      seriesCount: series.length,
      watchedCount: watched.length,
      watchlistCount: watchlist.length,
      watchingCount: watching.length,
      droppedCount: dropped.length,
      watchedMoviesCount: watchedMovies.length,
      watchedSeriesCount: watchedSeries.length,
      avgRating,
      ratedCount: ratedItems.length,
      ratingDist,
      topRated,
      genreList,
      monthlyActivity,
      maxMonthlyCount,
      recentlyWatched,
      totalHours,
    };
  }, [items]);

  return (
    <div className="dashboard-container">
      <Topbar
        title="Statistics"
        subtitle="Insights and watch patterns calculated from your Notion Movie Tracker."
      />

      <div className="sync-line">
        <button className="btn" onClick={handleRefresh} disabled={isRefreshing}>
          <RefreshCw size={14} className={isRefreshing ? 'spin' : ''} /> Refresh Stats
        </button>
      </div>

      {error && (
        <div className="dash-error-banner" style={{ marginBottom: 20 }}>
          <AlertCircle size={18} />
          <div className="dash-error-msg">
            <strong>Error connecting to Notion:</strong> {error}
          </div>
          <button type="button" className="btn" onClick={handleRefresh}>
            Retry
          </button>
        </div>
      )}

      {/* 1. OVERVIEW KPI CARDS */}
      <div className="stats-kpi-grid">
        <div className="stats-kpi-card">
          <div className="kpi-icon-wrap stat-movie">
            <Film size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-value">{stats.moviesCount}</span>
            <span className="kpi-label">Total Movies</span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="kpi-icon-wrap stat-series">
            <Tv size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-value">{stats.seriesCount}</span>
            <span className="kpi-label">Total Series</span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="kpi-icon-wrap stat-watched">
            <CheckCircle2 size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-value">{stats.watchedCount}</span>
            <span className="kpi-label">Watched Titles</span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="kpi-icon-wrap stat-watchlist">
            <Bookmark size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-value">{stats.watchlistCount}</span>
            <span className="kpi-label">In Watchlist</span>
          </div>
        </div>

        <div className="stats-kpi-card">
          <div className="kpi-icon-wrap stat-rating">
            <Star size={20} />
          </div>
          <div className="kpi-info">
            <span className="kpi-value">
              {stats.avgRating ? `${stats.avgRating} ★` : '—'}
            </span>
            <span className="kpi-label">Avg Rating ({stats.ratedCount})</span>
          </div>
        </div>
      </div>

      {/* 2. WATCHING ACTIVITY & MOVIES VS SERIES */}
      <div className="stats-two-col-grid" style={{ marginTop: 24 }}>
        {/* Monthly Activity Bar Chart */}
        <div className="stats-panel-card">
          <div className="stats-panel-head">
            <div className="panel-title-wrap">
              <TrendingUp size={16} className="text-accent" />
              <h3>Watching Activity</h3>
            </div>
            <span className="panel-sub-label">Watched per month</span>
          </div>

          {stats.monthlyActivity.length === 0 ? (
            <div className="dash-empty-box" style={{ margin: '20px 0' }}>
              <p>No dated watch activity recorded in Notion yet.</p>
            </div>
          ) : (
            <div className="monthly-chart-container">
              <div className="monthly-bars-row">
                {stats.monthlyActivity.map(([key, data]) => {
                  const heightPct = Math.round((data.total / stats.maxMonthlyCount) * 100);
                  const movieHeightPct = data.total > 0 ? (data.movies / data.total) * 100 : 0;
                  const seriesHeightPct = data.total > 0 ? (data.series / data.total) * 100 : 0;

                  return (
                    <div key={key} className="chart-bar-col">
                      <div className="chart-bar-track">
                        <div
                          className="chart-bar-fill"
                          style={{ height: `${Math.max(12, heightPct)}%` }}
                          title={`${data.label}: ${data.total} watched (${data.movies} movies, ${data.series} series)`}
                        >
                          {data.series > 0 && (
                            <div
                              className="bar-segment-series"
                              style={{ height: `${seriesHeightPct}%` }}
                            />
                          )}
                          {data.movies > 0 && (
                            <div
                              className="bar-segment-movie"
                              style={{ height: `${movieHeightPct}%` }}
                            />
                          )}
                          <span className="bar-count-tag">{data.total}</span>
                        </div>
                      </div>
                      <span className="chart-bar-label">{data.label.split(' ')[0]}</span>
                    </div>
                  );
                })}
              </div>

              {/* Chart Legend */}
              <div className="chart-legend-row">
                <span className="legend-item">
                  <span className="legend-dot movie-dot" /> Movies
                </span>
                <span className="legend-item">
                  <span className="legend-dot series-dot" /> Series
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Movies vs Series Comparison */}
        <div className="stats-panel-card">
          <div className="stats-panel-head">
            <div className="panel-title-wrap">
              <PieChart size={16} className="text-accent" />
              <h3>Movies vs Series</h3>
            </div>
            <span className="panel-sub-label">Library distribution</span>
          </div>

          <div className="ratio-comparison-content">
            {/* Split Comparison Bar */}
            <div className="split-progress-bar-wrap">
              <div
                className="split-fill-movies"
                style={{
                  width: `${stats.total > 0 ? (stats.moviesCount / stats.total) * 100 : 50}%`,
                }}
              />
              <div
                className="split-fill-series"
                style={{
                  width: `${stats.total > 0 ? (stats.seriesCount / stats.total) * 100 : 50}%`,
                }}
              />
            </div>

            <div className="split-stats-legend">
              <div className="split-stat-col">
                <span className="split-stat-title">
                  <Film size={13} style={{ color: '#78a0ff' }} /> Movies
                </span>
                <span className="split-stat-num">{stats.moviesCount} titles</span>
                <span className="split-stat-sub">
                  {stats.watchedMoviesCount} watched ({stats.moviesCount > 0 ? Math.round((stats.watchedMoviesCount / stats.moviesCount) * 100) : 0}%)
                </span>
              </div>

              <div className="split-stat-col text-right">
                <span className="split-stat-title" style={{ justifyContent: 'flex-end' }}>
                  <Tv size={13} style={{ color: '#b478ff' }} /> Series
                </span>
                <span className="split-stat-num">{stats.seriesCount} titles</span>
                <span className="split-stat-sub">
                  {stats.watchedSeriesCount} watched ({stats.seriesCount > 0 ? Math.round((stats.watchedSeriesCount / stats.seriesCount) * 100) : 0}%)
                </span>
              </div>
            </div>

            {/* Estimated Watch Time Box */}
            <div className="watch-time-box">
              <div className="watch-time-icon">
                <Clock size={20} />
              </div>
              <div className="watch-time-info">
                <div className="watch-time-value">~{stats.totalHours} Hours</div>
                <span className="watch-time-desc">
                  Estimated total watch time across {stats.watchedCount} completed titles
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* 3. RATINGS DISTRIBUTION & GENRES BREAKDOWN */}
      <div className="stats-two-col-grid" style={{ marginTop: 24 }}>
        {/* Rating Breakdown */}
        <div className="stats-panel-card">
          <div className="stats-panel-head">
            <div className="panel-title-wrap">
              <Star size={16} className="text-accent" />
              <h3>Rating Distribution</h3>
            </div>
            <span className="panel-sub-label">
              {stats.avgRating ? `Avg: ${stats.avgRating} ★` : 'No ratings yet'}
            </span>
          </div>

          <div className="ratings-dist-list">
            {[5, 4, 3, 2, 1].map((stars) => {
              const count = stats.ratingDist[stars] || 0;
              const pct = stats.ratedCount > 0 ? Math.round((count / stats.ratedCount) * 100) : 0;

              return (
                <div key={stars} className="rating-dist-row">
                  <div className="rating-row-label">
                    <span className="rating-stars-label">
                      {stars} ★
                    </span>
                  </div>
                  <div className="rating-progress-track">
                    <div
                      className="rating-progress-fill"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                  <span className="rating-row-count">{count}</span>
                </div>
              );
            })}
          </div>

          {/* Highest Rated Titles Mini Grid */}
          {stats.topRated.length > 0 && (
            <div className="top-rated-section" style={{ marginTop: 20 }}>
              <span className="overview-heading" style={{ marginBottom: 10, display: 'block' }}>
                Highest Rated Favorites
              </span>
              <div className="top-rated-mini-grid">
                {stats.topRated.map((it) => (
                  <div
                    key={it.id}
                    className="top-rated-mini-card"
                    onClick={() => setSelectedItem(it)}
                    role="button"
                    tabIndex={0}
                  >
                    <div className="top-mini-thumb">
                      {it.cover ? (
                        <img src={it.cover} alt={it.name} loading="lazy" />
                      ) : (
                        <div className="no-poster"><Film size={14} /></div>
                      )}
                      <span className="top-mini-star">{it.rating} ★</span>
                    </div>
                    <span className="top-mini-title">{it.name}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Most Watched Genres */}
        <div className="stats-panel-card">
          <div className="stats-panel-head">
            <div className="panel-title-wrap">
              <Award size={16} className="text-accent" />
              <h3>Genre Breakdown</h3>
            </div>
            <span className="panel-sub-label">{stats.genreList.length} genres tracked</span>
          </div>

          {stats.genreList.length === 0 ? (
            <div className="dash-empty-box" style={{ margin: '20px 0' }}>
              <p>No genres found in your Notion database.</p>
            </div>
          ) : (
            <div className="genre-stats-list">
              {stats.genreList.slice(0, 7).map((g) => (
                <div key={g.name} className="genre-stat-row-item">
                  <div className="genre-row-header">
                    <span className="genre-name-text">{g.name}</span>
                    <span className="genre-count-text">
                      <strong>{g.count}</strong> ({g.pct}%)
                    </span>
                  </div>
                  <div className="genre-track-bar">
                    <div
                      className="genre-fill-bar"
                      style={{ width: `${Math.max(5, g.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* 4. RECENT ACTIVITY LIST */}
      {stats.recentlyWatched.length > 0 && (
        <section className="dash-section" style={{ marginTop: 32 }}>
          <div className="dash-section-head">
            <div className="dash-section-title-wrap">
              <Clock size={16} />
              <h2>Recent Activity</h2>
            </div>
            <Link href="/history" className="dash-section-link">
              View full history <ArrowUpRight size={13} />
            </Link>
          </div>

          <div className="dash-cards-grid">
            {stats.recentlyWatched.map((it) => (
              <div
                key={it.id}
                className="recent-activity-card"
                onClick={() => setSelectedItem(it)}
                role="button"
                tabIndex={0}
              >
                <div className="recent-card-poster">
                  {it.cover ? (
                    <img src={it.cover} alt={it.name} loading="lazy" />
                  ) : (
                    <div className="no-poster">
                      {it.type === 'Movie' ? <Film size={20} /> : <Tv size={20} />}
                    </div>
                  )}
                  <span className="recent-card-type">{it.type || 'Movie'}</span>
                </div>

                <div className="recent-card-info">
                  <span className="recent-card-title" title={it.name}>
                    {it.name}
                  </span>
                  <div className="recent-card-meta">
                    {it.dateWatched && (
                      <span className="recent-date">
                        <Calendar size={10} /> {new Date(it.dateWatched).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}
                      </span>
                    )}
                    {it.rating ? (
                      <span className="recent-stars text-accent">
                        {it.rating} ★
                      </span>
                    ) : null}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* Detail Modal */}
      {selectedItem && (
        <MediaDetailModal
          item={selectedItem}
          onClose={() => setSelectedItem(null)}
          onSaved={() => {
            loadData();
          }}
        />
      )}
    </div>
  );
}
