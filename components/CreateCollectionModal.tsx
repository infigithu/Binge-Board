'use client';
import { useEffect, useState } from 'react';
import {
  Search, X, ArrowLeft, Film, Tv, Loader2, Check, Plus, Layers, AlertCircle
} from 'lucide-react';
import {
  Collection, CollectionItem, TMDBSeriesData, createCollection, getCollections
} from '@/lib/collections';
import { startTvSync } from '@/lib/sync-store';

type TMDBResult = {
  id: number;
  media_type?: 'movie' | 'tv' | 'collection' | string;
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string | null;
  backdrop_path?: string | null;
  overview?: string;
};

type TMDBCollectionPart = {
  id: number;
  title?: string;
  name?: string;
  media_type?: string;
  poster_path?: string | null;
  release_date?: string;
  first_air_date?: string;
};

export function CreateCollectionModal({
  onClose,
  onCreated,
}: {
  onClose: () => void;
  onCreated: (col?: any) => void;
}) {
  const [step, setStep] = useState<'search' | 'configure'>('search');
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<TMDBResult[]>([]);
  const [searching, setSearching] = useState(false);
  const [searchErr, setSearchErr] = useState('');

  const [selected, setSelected] = useState<TMDBResult | null>(null);
  const [collectionParts, setCollectionParts] = useState<TMDBCollectionPart[]>([]);
  const [seriesData, setSeriesData] = useState<TMDBSeriesData | null>(null);
  const [loadingDetails, setLoadingDetails] = useState(false);

  // Config form
  const [colName, setColName] = useState('');
  const [colDesc, setColDesc] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState('');
  const [syncSuccess, setSyncSuccess] = useState(false);
  const [err, setErr] = useState('');

  // Debounced search
  useEffect(() => {
    if (step !== 'search') return;
    const trimmed = query.trim();
    if (trimmed.length < 2) { setResults([]); setSearching(false); return; }
    setSearching(true);
    setSearchErr('');
    const t = setTimeout(async () => {
      try {
        const r = await fetch('/api/tmdb/search?q=' + encodeURIComponent(trimmed));
        const j = await r.json();
        if (!r.ok) throw new Error(j.error || 'Search failed');
        // Include movies, tv shows, and official collections
        const filtered = (j.results || []).filter(
          (x: any) => x.media_type === 'movie' || x.media_type === 'tv' || x.media_type === 'collection'
        );
        setResults(filtered);
      } catch (e: any) {
        setSearchErr(e.message);
      } finally {
        setSearching(false);
      }
    }, 350);
    return () => clearTimeout(t);
  }, [query, step]);

  async function handleSelect(item: TMDBResult) {
    setSelected(item);
    setColName(item.title || item.name || '');
    setColDesc(item.overview || '');
    setErr('');
    setStep('configure');

    // If it's a TV series, fetch preliminary structure
    if (item.media_type === 'tv') {
      setLoadingDetails(true);
      try {
        const r = await fetch(`/api/tmdb/tv?id=${item.id}`);
        if (r.ok) {
          const data: TMDBSeriesData = await r.json();
          setSeriesData(data);
          if (data.overview && !colDesc) setColDesc(data.overview);
        }
      } catch {}
      setLoadingDetails(false);
    } else if (item.media_type === 'collection') {
      // Official TMDB movie collection
      setLoadingDetails(true);
      try {
        const r = await fetch(`/api/tmdb/collection?id=${item.id}`);
        if (r.ok) {
          const data = await r.json();
          setCollectionParts(data.parts || []);
        }
      } catch {}
      setLoadingDetails(false);
    } else {
      // Single movie
      setCollectionParts([item as TMDBCollectionPart]);
    }
  }

  function handleBack() {
    setStep('search');
    setSelected(null);
    setCollectionParts([]);
    setSeriesData(null);
    setColName('');
    setColDesc('');
    setErr('');
    setSyncSuccess(false);
  }

  async function handleSave() {
    if (!selected || !colName.trim()) return;
    setSyncing(true);
    setErr('');

    const isTv = selected.media_type === 'tv';

    if (isTv) {
      // Hand the sync off to the background store and close the modal right away,
      // so the user can keep using the app while Notion is being populated.
      startTvSync({
        tmdbId: selected.id,
        name: colName,
        description: colDesc,
        poster: (seriesData?.posterPath || selected.poster_path) || null,
        backdrop: (seriesData?.backdropPath || selected.backdrop_path) || null,
        seriesData,
      });
      setSyncing(false);
      onClose();
    } else {
      // Franchise collection
      const items: CollectionItem[] = collectionParts.map((p) => ({
        tmdbId: p.id,
        tmdbType: (p.media_type === 'tv' ? 'tv' : 'movie') as 'movie' | 'tv',
        title: p.title || p.name || '',
        posterPath: p.poster_path || null,
      }));

      if (items.length === 0) {
        items.push({
          tmdbId: selected.id,
          tmdbType: 'movie',
          title: selected.title || selected.name || '',
          posterPath: selected.poster_path || null,
        });
      }

      const col = createCollection({
        name: colName.trim(),
        description: colDesc.trim(),
        type: 'franchise',
        posterPath: selected.poster_path || null,
        backdropPath: selected.backdrop_path || null,
        tmdbCollectionId: selected.media_type === 'collection' ? selected.id : undefined,
        items,
        watchedEpisodes: {},
      });

      setSyncing(false);
      onCreated(col);
      onClose();
    }
  }

  const year = (selected?.release_date || selected?.first_air_date || '').slice(0, 4);

  return (
    <div className="modal-backdrop" onMouseDown={(e) => e.currentTarget === e.target && !syncing && onClose()}>
      <div className="modal create-col-modal">
        {/* Header */}
        <div className="modal-header">
          <div>
            <div className="eyebrow">{step === 'search' ? 'ADD TO COLLECTIONS' : 'CONFIRM & SYNC'}</div>
            <h2>{step === 'search' ? 'Search for a TV series or franchise' : colName || 'New Collection'}</h2>
          </div>
          {!syncing && (
            <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
              <X size={17} />
            </button>
          )}
        </div>

        {/* STEP 1 — Search */}
        {step === 'search' && (
          <div className="col-search-step">
            <div className="tmdb-search-bar">
              <Search size={16} className="search-icon" />
              <input
                autoFocus
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Breaking Bad, Succession, The Bear, Marvel…"
              />
              {query && (
                <button type="button" className="clear-btn" onClick={() => setQuery('')}>
                  <X size={14} />
                </button>
              )}
            </div>

            {searching && (
              <div className="search-state">
                <Loader2 size={18} className="spin" /> Searching TMDB…
              </div>
            )}

            {searchErr && <p className="error-text" style={{ marginTop: 10 }}>{searchErr}</p>}

            {!searching && query.trim().length >= 2 && results.length === 0 && !searchErr && (
              <div className="tmdb-empty">No results for &ldquo;{query.trim()}&rdquo;</div>
            )}

            {!searching && results.length > 0 && (
              <div className="col-search-results">
                {results.map((r) => {
                  const y = (r.release_date || r.first_air_date || '').slice(0, 4);
                  const isTv = r.media_type === 'tv';
                  const isCol = r.media_type === 'collection';
                  const label = isCol ? 'Collection' : isTv ? 'TV Series' : 'Movie';

                  return (
                    <button
                      key={`${r.media_type}-${r.id}`}
                      type="button"
                      className="col-search-row"
                      onClick={() => handleSelect(r)}
                    >
                      <div className="col-search-thumb">
                        {r.poster_path
                          ? <img src={`https://image.tmdb.org/t/p/w92${r.poster_path}`} alt="" loading="lazy" />
                          : <div className="col-search-no-img">
                              {isTv ? <Tv size={16} /> : <Film size={16} />}
                            </div>
                        }
                      </div>
                      <div className="col-search-info">
                        <div className="col-search-title">{r.title || r.name}</div>
                        <div className="col-search-meta">
                          {y ? `${y} · ` : ''}{label}
                          {isCol && (
                            <span className="col-collection-badge"><Layers size={10} /> TMDB Collection</span>
                          )}
                          {isTv && (
                            <span className="col-collection-badge" style={{ color: '#b478ff', background: 'rgba(180,120,255,0.1)' }}>
                              <Tv size={10} /> Notion Sync
                            </span>
                          )}
                        </div>
                      </div>
                      <ArrowLeft size={14} className="col-search-arrow" style={{ transform: 'rotate(180deg)' }} />
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 2 — Configure */}
        {step === 'configure' && selected && (
          <div className="col-configure-step">
            {!syncing && (
              <button type="button" className="btn back-btn" onClick={handleBack}>
                <ArrowLeft size={14} /> Back to search
              </button>
            )}

            {/* Selected item preview */}
            <div className="col-selected-preview">
              <div className="col-selected-poster">
                {selected.poster_path
                  ? <img src={`https://image.tmdb.org/t/p/w185${selected.poster_path}`} alt="" />
                  : <div className="no-poster">{selected.media_type === 'tv' ? <Tv size={28} /> : <Film size={28} />}</div>
                }
              </div>
              <div className="col-selected-info">
                <div className="detail-header-row">
                  <div className="detail-title">{selected.title || selected.name}</div>
                  <span className="detail-media-tag">
                    {selected.media_type === 'collection' ? 'Collection'
                      : selected.media_type === 'tv' ? 'TV Series' : 'Movie'}
                  </span>
                </div>
                {year && <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>{year}</div>}
                
                {loadingDetails && (
                  <div className="search-state" style={{ justifyContent: 'flex-start', padding: '8px 0' }}>
                    <Loader2 size={14} className="spin" />
                    <span style={{ fontSize: 12 }}>
                      {selected.media_type === 'tv' ? 'Reading season structure from TMDB…' : 'Loading titles from TMDB…'}
                    </span>
                  </div>
                )}

                {!loadingDetails && seriesData && (
                  <div style={{ fontSize: 12, color: 'var(--accent)', marginTop: 6, display: 'flex', alignItems: 'center', gap: 6 }}>
                    <Check size={13} />
                    <span>
                      {seriesData.seasons.length} season{seriesData.seasons.length !== 1 ? 's' : ''} · {seriesData.numberOfEpisodes} episode{seriesData.numberOfEpisodes !== 1 ? 's' : ''} will be synced to Notion
                    </span>
                  </div>
                )}

                {!loadingDetails && collectionParts.length > 0 && (
                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 6 }}>
                    {collectionParts.length} title{collectionParts.length !== 1 ? 's' : ''} will be tracked
                  </div>
                )}
              </div>
            </div>

            {/* Syncing Progress Banner */}
            {syncing && (
              <div className="notion-sync-progress-banner">
                {syncSuccess ? (
                  <Check size={20} className="text-accent" />
                ) : (
                  <Loader2 size={20} className="spin text-accent" />
                )}
                <div className="sync-banner-text">
                  <strong>{syncSuccess ? 'Sync Complete!' : 'Writing to Notion Database...'}</strong>
                  <p>{syncMessage}</p>
                </div>
              </div>
            )}

            {err && (
              <div className="error-banner" style={{ marginTop: 12 }}>
                <AlertCircle size={15} style={{ marginRight: 6 }} />
                <span>{err}</span>
              </div>
            )}

            {/* Name & description form */}
            {!syncing && (
              <div className="form-grid" style={{ marginTop: 16 }}>
                <div className="field full">
                  <label>Collection Name</label>
                  <input
                    value={colName}
                    onChange={(e) => setColName(e.target.value)}
                    placeholder="e.g. Breaking Bad, Succession, Marvel"
                  />
                </div>
                <div className="field full">
                  <label>Description (optional)</label>
                  <input
                    value={colDesc}
                    onChange={(e) => setColDesc(e.target.value)}
                    placeholder="A short description of this collection"
                  />
                </div>
              </div>
            )}

            <div className="modal-actions">
              {!syncing && (
                <button type="button" className="btn" onClick={onClose}>Cancel</button>
              )}
              <button
                type="button"
                className="btn primary"
                onClick={handleSave}
                disabled={syncing || !colName.trim() || loadingDetails}
              >
                {syncing ? (
                  <><Loader2 size={14} className="spin" /> Syncing with Notion…</>
                ) : (
                  <><Plus size={14} /> {selected.media_type === 'tv' ? 'Sync to Notion' : 'Create Collection'}</>
                )}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
