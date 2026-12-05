'use client';
import {useEffect,useState} from 'react';
import {Search, X, ArrowLeft, Star, Film, Tv, Calendar, Check, Loader2} from 'lucide-react';

type TMDBItem = {
  id: number;
  media_type: 'movie' | 'tv';
  title?: string;
  name?: string;
  release_date?: string;
  first_air_date?: string;
  poster_path?: string;
  overview?: string;
  vote_average?: number;
  genre_ids?: number[];
  genres?: { id: number; name: string }[];
};

export function AddModal({onClose,onCreated}:{onClose:()=>void;onCreated:()=>void}){
  const [query,setQuery]=useState('');
  const [results,setResults]=useState<TMDBItem[]>([]);
  const [selected,setSelected]=useState<TMDBItem|null>(null);
  const [selectedDetails,setSelectedDetails]=useState<TMDBItem|null>(null);
  const [loadingDetails,setLoadingDetails]=useState(false);
  
  const [type,setType]=useState<'Movie'|'Web-Series'>('Movie');
  const [status,setStatus]=useState<'Want-to-watch'|'Watching'|'Watched'>('Want-to-watch');
  const [dateWatched,setDateWatched]=useState(new Date().toISOString().split('T')[0]);
  const [rating,setRating]=useState('');
  
  const [busy,setBusy]=useState(false);
  const [searching,setSearching]=useState(false);
  const [err,setErr]=useState('');
  const [success,setSuccess]=useState(false);

  // Debounced TMDB Search
  useEffect(()=>{
    if(selected) return;
    const trimmed = query.trim();
    if(trimmed.length < 2){
      setResults([]);
      setSearching(false);
      return;
    }
    setSearching(true);
    setErr('');
    const t = setTimeout(async()=>{
      try{
        const r = await fetch('/api/tmdb/search?q='+encodeURIComponent(trimmed));
        const j = await r.json();
        if(!r.ok) throw new Error(j.error || 'Search failed');
        const items = (j.results || []).filter((x:any)=>x.media_type==='movie'||x.media_type==='tv');
        setResults(items);
      }catch(e:any){
        setErr(e.message);
        setResults([]);
      }finally{
        setSearching(false);
      }
    }, 350);
    return ()=>clearTimeout(t);
  },[query, selected]);

  // Fetch detailed info on select
  async function handleSelect(item: TMDBItem){
    setSelected(item);
    setType(item.media_type==='tv'?'Web-Series':'Movie');
    setLoadingDetails(true);
    setErr('');
    try {
      const r = await fetch(`/api/tmdb/details?type=${item.media_type}&id=${item.id}`);
      if(r.ok){
        const details = await r.json();
        setSelectedDetails(details);
      }
    } catch {} finally {
      setLoadingDetails(false);
    }
  }

  function handleBackToSearch(){
    setSelected(null);
    setSelectedDetails(null);
    setErr('');
  }

  async function submit(e:React.FormEvent){
    e.preventDefault();
    if(!selected) return;
    setBusy(true);
    setErr('');
    try{
      const title = selected.title || selected.name || query.trim();
      const poster = selected.poster_path ? `https://image.tmdb.org/t/p/w500${selected.poster_path}` : null;
      
      const payload = {
        name: title,
        type,
        status,
        dateWatched: status === 'Watched' ? dateWatched || null : null,
        rating: rating ? Number(rating) : null,
        cover: poster,
      };

      const r = await fetch('/api/notion/items', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const j = await r.json();
      if(!r.ok) throw new Error(j.error || 'Could not add to library');

      setSuccess(true);
      setTimeout(()=>{
        onCreated();
        onClose();
      }, 600);
    }catch(e:any){
      setErr(e.message);
    }finally{
      setBusy(false);
    }
  }

  const activeItem = selectedDetails || selected;
  const releaseYear = (activeItem?.release_date || activeItem?.first_air_date || '').slice(0, 4);
  const displayGenres = activeItem?.genres?.map(g => g.name).slice(0, 4) || [];

  return (
    <div className="modal-backdrop" onMouseDown={e => e.currentTarget === e.target && onClose()}>
      <div className="modal tmdb-modal">
        <div className="modal-header">
          <div>
            <div className="eyebrow">{selected ? 'CONFIRM & CUSTOMIZE' : 'ADD TO BINGE BOARD'}</div>
            <h2>{selected ? 'Add to your library' : 'Search for a movie or series'}</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <X size={18}/>
          </button>
        </div>

        {/* STEP 1: Search View */}
        {!selected && (
          <div className="tmdb-search-step">
            <div className="search-wrap tmdb-search-bar">
              <Search size={18} className="search-icon"/>
              <input 
                autoFocus 
                value={query} 
                onChange={e => setQuery(e.target.value)} 
                placeholder="Search for a movie or series…" 
              />
              {query && (
                <button type="button" className="clear-btn" onClick={() => setQuery('')}>
                  <X size={15}/>
                </button>
              )}
            </div>

            {searching && (
              <div className="search-state">
                <Loader2 size={20} className="spin"/>
                <span>Searching TMDB…</span>
              </div>
            )}

            {!searching && query.trim().length >= 2 && results.length === 0 && !err && (
              <div className="empty tmdb-empty">
                No results found for &ldquo;{query.trim()}&rdquo;. Try another title.
              </div>
            )}

            {err && <p className="error-text" style={{marginTop: 12}}>{err}</p>}

            {!searching && results.length > 0 && (
              <div className="tmdb-results-grid">
                {results.map(r => {
                  const year = (r.release_date || r.first_air_date || '').slice(0, 4);
                  const isTv = r.media_type === 'tv';
                  return (
                    <button 
                      type="button" 
                      className="tmdb-card" 
                      key={`${r.media_type}-${r.id}`} 
                      onClick={() => handleSelect(r)}
                    >
                      <div className="tmdb-card-poster">
                        {r.poster_path ? (
                          <img src={`https://image.tmdb.org/t/p/w342${r.poster_path}`} alt="" loading="lazy" />
                        ) : (
                          <div className="no-poster">
                            {isTv ? <Tv size={24}/> : <Film size={24}/>}
                          </div>
                        )}
                        <span className="media-badge">
                          {isTv ? 'Series' : 'Movie'}
                        </span>
                        {r.vote_average ? (
                          <span className="vote-badge">
                            <Star size={11} fill="currentColor"/> {r.vote_average.toFixed(1)}
                          </span>
                        ) : null}
                      </div>
                      <div className="tmdb-card-info">
                        <div className="tmdb-card-title">{r.title || r.name}</div>
                        <div className="tmdb-card-meta">
                          {year || '—'} · {isTv ? 'Web-Series' : 'Movie'}
                        </div>
                        {r.overview && (
                          <p className="tmdb-card-overview">{r.overview}</p>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* STEP 2: Selected / Detail Confirmation View */}
        {selected && (
          <form onSubmit={submit} className="tmdb-detail-step">
            <button type="button" className="btn back-btn" onClick={handleBackToSearch}>
              <ArrowLeft size={15}/> Back to search results
            </button>

            <div className="selected-detail-card">
              <div className="detail-poster">
                {selected.poster_path ? (
                  <img src={`https://image.tmdb.org/t/p/w500${selected.poster_path}`} alt="" />
                ) : (
                  <div className="no-poster-large">
                    {selected.media_type === 'tv' ? <Tv size={36}/> : <Film size={36}/>}
                  </div>
                )}
              </div>
              <div className="detail-info">
                <div className="detail-header-row">
                  <h3 className="detail-title">{selected.title || selected.name}</h3>
                  <span className="detail-media-tag">
                    {selected.media_type === 'tv' ? 'Series' : 'Movie'}
                  </span>
                </div>

                <div className="detail-meta-row">
                  {releaseYear && <span>{releaseYear}</span>}
                  {activeItem?.vote_average ? (
                    <span className="rating-pill">
                      <Star size={12} fill="currentColor"/> {activeItem.vote_average.toFixed(1)} / 10 TMDB
                    </span>
                  ) : null}
                  {loadingDetails && <span className="muted" style={{fontSize: 11}}>Loading full details…</span>}
                </div>

                {displayGenres.length > 0 && (
                  <div className="genre-pill-list">
                    {displayGenres.map(g => (
                      <span key={g} className="genre-pill">{g}</span>
                    ))}
                  </div>
                )}

                <p className="detail-overview">
                  {activeItem?.overview || 'No overview available for this title.'}
                </p>
              </div>
            </div>

            <div className="detail-form-section">
              <div className="form-grid">
                <div className="field">
                  <label>Type in Tracker</label>
                  <select value={type} onChange={e => setType(e.target.value as any)}>
                    <option value="Movie">Movie</option>
                    <option value="Web-Series">Web-Series</option>
                  </select>
                </div>

                <div className="field">
                  <label>Initial Status</label>
                  <select value={status} onChange={e => setStatus(e.target.value as any)}>
                    <option value="Want-to-watch">Want-to-watch</option>
                    <option value="Watching">Watching</option>
                    <option value="Watched">Watched</option>
                  </select>
                </div>

                {status === 'Watched' && (
                  <div className="field">
                    <label>Date Watched</label>
                    <input 
                      type="date" 
                      value={dateWatched} 
                      onChange={e => setDateWatched(e.target.value)} 
                    />
                  </div>
                )}

                <div className="field">
                  <label>My Rating (Optional)</label>
                  <select value={rating} onChange={e => setRating(e.target.value)}>
                    <option value="">Unrated</option>
                    <option value="5">★★★★★ (5)</option>
                    <option value="4">★★★★☆ (4)</option>
                    <option value="3">★★★☆☆ (3)</option>
                    <option value="2">★★☆☆☆ (2)</option>
                    <option value="1">★☆☆☆☆ (1)</option>
                  </select>
                </div>
              </div>
            </div>

            {err && (
              <div className="error-banner">
                <span>{err}</span>
              </div>
            )}

            {success && (
              <div className="success-banner">
                <Check size={16}/> Added to your Binge Board library!
              </div>
            )}

            <div className="modal-actions">
              <button type="button" className="btn" onClick={onClose} disabled={busy}>
                Cancel
              </button>
              <button className="btn primary" disabled={busy || success}>
                {busy ? (
                  <>
                    <Loader2 size={15} className="spin" style={{marginRight: 6}}/>
                    Adding to Notion…
                  </>
                ) : (
                  'Add to Binge Board'
                )}
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

