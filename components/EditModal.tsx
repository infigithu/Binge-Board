'use client';
import { useState } from 'react';
import { MediaItem } from '@/lib/demo';

export function EditModal({
  item,
  onClose,
  onSaved,
}: {
  item: MediaItem;
  onClose: () => void;
  onSaved: () => void;
}) {
  const [name, setName] = useState(item.name);
  const [type, setType] = useState(item.type || 'Movie');
  const [status, setStatus] = useState(item.status || 'Want-to-watch');
  const [rating, setRating] = useState(item.rating != null ? String(item.rating) : '');
  const [date, setDate] = useState(item.dateWatched || '');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');

  async function save(e: any) {
    e.preventDefault();
    setBusy(true);
    try {
      const r = await fetch('/api/notion/items', {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          id: item.id,
          changes: {
            name,
            type,
            status,
            rating: rating ? Number(rating) : null,
            dateWatched: date || null,
          },
        }),
      });
      const j = await r.json();
      if (!r.ok) throw new Error(j.error || 'Update failed');
      onSaved();
      onClose();
    } catch (e: any) {
      setErr(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal-backdrop" onMouseDown={e => e.currentTarget === e.target && onClose()}>
      <form className="modal" onSubmit={save}>
        <h2>Edit {item.name}</h2>
        <div className="form-grid">
          <div className="field full">
            <label>Name</label>
            <input value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className="field">
            <label>Type</label>
            <select value={type} onChange={e => setType(e.target.value)}>
              <option>Movie</option>
              <option>Web-Series</option>
              <option>Documentary</option>
              <option>Anime</option>
            </select>
          </div>
          <div className="field">
            <label>Status</label>
            <select value={status} onChange={e => setStatus(e.target.value)}>
              <option>Want-to-watch</option>
              <option>Watching</option>
              <option>Watched</option>
              <option>Dropped</option>
            </select>
          </div>
          <div className="field">
            <label>My rating</label>
            <select value={rating} onChange={e => setRating(e.target.value)}>
              <option value="">Unrated</option>
              {[1, 2, 3, 4, 5].map(n => (
                <option key={n} value={String(n)}>{'★'.repeat(n)}</option>
              ))}
            </select>
          </div>
          <div className="field">
            <label>Date watched</label>
            <input type="date" value={date} onChange={e => setDate(e.target.value)} />
          </div>
        </div>
        {err && <p style={{ color: 'var(--danger)' }}>{err}</p>}
        <div className="modal-actions">
          <button type="button" className="btn" onClick={onClose}>Cancel</button>
          <button className="btn primary" disabled={busy}>
            {busy ? 'Saving…' : 'Save to Notion'}
          </button>
        </div>
      </form>
    </div>
  );
}
