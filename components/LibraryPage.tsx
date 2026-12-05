'use client';
import { useEffect, useMemo, useState } from 'react';
import { Topbar } from './Topbar';
import { MediaCard } from './MediaCard';
import { AddModal } from './AddModal';
import { MediaItem } from '@/lib/demo';
import {
  RefreshCw, AlertCircle, Plus, Search, Filter, X, Calendar, Star,
  ArrowUpDown, CheckCircle2, Bookmark
} from 'lucide-react';

export function LibraryPage({
  title,
  typeFilter,
  statusFilter,
  sort: defaultSort,
  groupByMonth = false,
}: {
  title: string;
  typeFilter?: string;
  statusFilter?: string;
  sort?: 'rating' | 'date';
  groupByMonth?: boolean;
}) {
  const [items, setItems] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [showAdd, setShowAdd] = useState(false);

  // Filters
  const [q, setQ] = useState('');
  const [selectedGenre, setSelectedGenre] = useState('All');
  const [selectedStatus, setSelectedStatus] = useState(statusFilter || 'All');
  const [selectedRating, setSelectedRating] = useState('All');
  const [currentSort, setCurrentSort] = useState<string>(
    defaultSort === 'rating' ? 'rating-desc' : defaultSort === 'date' ? 'date-desc' : 'newest'
  );

  async function load() {
    setError(null);
    try {
      const r = await fetch('/api/notion/items', { cache: 'no-store' });
      const j = await r.json();
      if (!r.ok || j.error) {
        throw new Error(j.error || 'Failed to load data from Notion');
      }
      setItems(j.items || []);
    } catch (e: any) {
      setError(e.message);
      setItems([]);
    } finally {
      setLoading(false);
      setIsRefreshing(false);
    }
  }

  useEffect(() => {
    load();
    const t = setInterval(load, 60000);
    return () => clearInterval(t);
  }, []);

  function handleRefresh() {
    setIsRefreshing(true);
    load();
  }

  // Extract all unique genres from the items
  const availableGenres = useMemo(() => {
    const set = new Set<string>();
    for (const it of items) {
      if (typeFilter && it.type !== typeFilter) continue;
      if (it.genres && Array.isArray(it.genres)) {
        for (const g of it.genres) {
          const trimmed = g.trim();
          if (trimmed) set.add(trimmed);
        }
      }
    }
    return Array.from(set).sort();
  }, [items, typeFilter]);

  // Filtered and Sorted Items
  const filtered = useMemo(() => {
    return items
      .filter((x) => {
        // Base type filter
        if (typeFilter && x.type !== typeFilter) return false;

        // Base status prop filter (for dedicated routes like Watchlist)
        if (statusFilter && x.status !== statusFilter) return false;

        // Selected status filter dropdown
        if (selectedStatus !== 'All' && x.status !== selectedStatus) return false;

        // Selected genre filter
        if (selectedGenre !== 'All') {
          const hasGenre = (x.genres || []).some(
            (g) => g.toLowerCase() === selectedGenre.toLowerCase()
          );
          if (!hasGenre) return false;
        }

        // Selected rating filter
        if (selectedRating !== 'All') {
          const r = x.rating || 0;
          if (selectedRating === '5' && r !== 5) return false;
          if (selectedRating === '4+' && r < 4) return false;
          if (selectedRating === '3+' && r < 3) return false;
          if (selectedRating === 'unrated' && (x.rating !== null && x.rating !== 0)) return false;
        }

        // Search Query
        if (q.trim()) {
          const queryLower = q.toLowerCase();
          const matchTitle = x.name.toLowerCase().includes(queryLower);
          const matchGenre = (x.genres || []).some((g) => g.toLowerCase().includes(queryLower));
          const matchType = (x.type || '').toLowerCase().includes(queryLower);
          if (!matchTitle && !matchGenre && !matchType) return false;
        }

        return true;
      })
      .sort((a, b) => {
        if (currentSort === 'rating-desc') {
          return (b.rating || 0) - (a.rating || 0);
        }
        if (currentSort === 'rating-asc') {
          return (a.rating || 0) - (b.rating || 0);
        }
        if (currentSort === 'date-desc') {
          const dateA = a.dateWatched || a.editedAt || '';
          const dateB = b.dateWatched || b.editedAt || '';
          return String(dateB).localeCompare(String(dateA));
        }
        if (currentSort === 'date-asc') {
          const dateA = a.dateWatched || a.editedAt || '';
          const dateB = b.dateWatched || b.editedAt || '';
          return String(dateA).localeCompare(String(dateB));
        }
        if (currentSort === 'title-asc') {
          return a.name.localeCompare(b.name);
        }
        if (currentSort === 'title-desc') {
          return b.name.localeCompare(a.name);
        }
        // Default: newest
        return String(b.editedAt || b.dateWatched || '').localeCompare(
          String(a.editedAt || a.dateWatched || '')
        );
      });
  }, [
    items,
    q,
    selectedGenre,
    selectedStatus,
    selectedRating,
    currentSort,
    typeFilter,
    statusFilter,
  ]);

  const hasActiveFilters = q || selectedGenre !== 'All' || (selectedStatus !== 'All' && !statusFilter) || selectedRating !== 'All';

  function resetFilters() {
    setQ('');
    setSelectedGenre('All');
    if (!statusFilter) setSelectedStatus('All');
    setSelectedRating('All');
  }

  // History timeline grouping by Month and Year
  const historyGroups = useMemo(() => {
    if (!groupByMonth && title !== 'History') return [];

    const map = new Map<string, MediaItem[]>();

    for (const item of filtered) {
      let groupKey = 'Earlier / Undated';
      if (item.dateWatched) {
        const d = new Date(item.dateWatched);
        if (!isNaN(d.getTime())) {
          groupKey = d.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
        }
      }
      if (!map.has(groupKey)) map.set(groupKey, []);
      map.get(groupKey)!.push(item);
    }

    return Array.from(map.entries());
  }, [filtered, groupByMonth, title]);

  const isHistoryView = (groupByMonth || title === 'History');

  return (
    <div className="dashboard-container">
      <Topbar
        title={title}
        subtitle={`${items.length} titles in your Notion tracker`}
        onAdd={() => setShowAdd(true)}
      />

      <div className="sync-line">
        <button className="btn" onClick={handleRefresh} disabled={isRefreshing}>
          <RefreshCw size={14} className={isRefreshing ? 'spin' : ''} /> Refresh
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

      {/* Enhanced Filter Bar */}
      <div className="library-filter-bar">
        {/* Search Box */}
        <div className="filter-search-wrap">
          <Search size={15} className="filter-search-icon" />
          <input
            type="text"
            className="filter-search-input"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={`Search ${title.toLowerCase()} by title, genre…`}
          />
          {q && (
            <button
              type="button"
              className="dash-search-clear"
              onClick={() => setQ('')}
              aria-label="Clear search"
            >
              <X size={13} />
            </button>
          )}
        </div>

        {/* Dropdown Filters Row */}
        <div className="filter-dropdowns-group">
          {/* Genre Filter */}
          <select
            className="select filter-select"
            value={selectedGenre}
            onChange={(e) => setSelectedGenre(e.target.value)}
            aria-label="Filter by genre"
          >
            <option value="All">All Genres</option>
            {availableGenres.map((g) => (
              <option key={g} value={g}>{g}</option>
            ))}
          </select>

          {/* Status Filter (shown when not fixed by route) */}
          {!statusFilter && (
            <select
              className="select filter-select"
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              aria-label="Filter by status"
            >
              <option value="All">All Statuses</option>
              <option value="Want-to-watch">Want to Watch</option>
              <option value="Watching">Watching</option>
              <option value="Watched">Watched</option>
              <option value="Dropped">Dropped</option>
            </select>
          )}

          {/* Rating Filter */}
          <select
            className="select filter-select"
            value={selectedRating}
            onChange={(e) => setSelectedRating(e.target.value)}
            aria-label="Filter by rating"
          >
            <option value="All">All Ratings</option>
            <option value="5">★★★★★ (5 Stars)</option>
            <option value="4+">★★★★+ (4+ Stars)</option>
            <option value="3+">★★★+ (3+ Stars)</option>
            <option value="unrated">Unrated</option>
          </select>

          {/* Sort Dropdown */}
          <select
            className="select filter-select"
            value={currentSort}
            onChange={(e) => setCurrentSort(e.target.value)}
            aria-label="Sort items"
          >
            <option value="date-desc">Newest Watched / Added</option>
            <option value="date-asc">Oldest Watched / Added</option>
            <option value="rating-desc">Rating (High to Low)</option>
            <option value="rating-asc">Rating (Low to High)</option>
            <option value="title-asc">Title (A → Z)</option>
            <option value="title-desc">Title (Z → A)</option>
          </select>

          {/* Clear Filters Button */}
          {hasActiveFilters && (
            <button
              type="button"
              className="btn filter-clear-btn"
              onClick={resetFilters}
            >
              <X size={13} /> Reset
            </button>
          )}
        </div>
      </div>

      {/* Results Count Bar */}
      <div className="filter-summary-row">
        <span className="filter-count-text">
          Showing <strong>{filtered.length}</strong> {filtered.length === 1 ? 'title' : 'titles'}
          {hasActiveFilters && ` matching filters`}
        </span>
      </div>

      {/* Loading Skeletons */}
      {loading ? (
        <div className="grid-list">
          {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <div key={n} className="dash-skeleton-card" style={{ aspectRatio: '2/3' }} />
          ))}
        </div>
      ) : filtered.length > 0 ? (
        // History Timeline View (grouped by Month/Year)
        isHistoryView ? (
          <div className="history-timeline-container">
            {historyGroups.map(([monthYear, groupItems]) => (
              <div key={monthYear} className="history-month-group">
                <div className="history-month-header">
                  <div className="history-month-title-wrap">
                    <Calendar size={14} className="text-accent" />
                    <h3>{monthYear}</h3>
                  </div>
                  <span className="history-month-badge">
                    {groupItems.length} {groupItems.length === 1 ? 'title' : 'titles'}
                  </span>
                </div>
                <div className="grid-list">
                  {groupItems.map((x) => (
                    <MediaCard key={x.id} item={x} onSaved={load} />
                  ))}
                </div>
              </div>
            ))}
          </div>
        ) : (
          // Standard Grid View
          <div className="grid-list">
            {filtered.map((x) => (
              <MediaCard key={x.id} item={x} onSaved={load} />
            ))}
          </div>
        )
      ) : (
        <div className="empty">
          <p>Nothing found in {title}.</p>
          {hasActiveFilters ? (
            <button
              type="button"
              className="btn"
              style={{ marginTop: 10, fontSize: 13 }}
              onClick={resetFilters}
            >
              Clear active filters
            </button>
          ) : (
            <button
              type="button"
              className="btn primary"
              style={{ marginTop: 10, fontSize: 13 }}
              onClick={() => setShowAdd(true)}
            >
              <Plus size={14} /> Add New
            </button>
          )}
        </div>
      )}

      {showAdd && (
        <AddModal onClose={() => setShowAdd(false)} onCreated={load} />
      )}
    </div>
  );
}
