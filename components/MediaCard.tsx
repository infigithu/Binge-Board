'use client';
import { useState } from 'react';
import { Pencil, Calendar, Star } from 'lucide-react';
import { Poster } from './Poster';
import { EditModal } from './EditModal';
import { MediaDetailModal } from './MediaDetailModal';
import { MediaItem } from '@/lib/demo';

export function MediaCard({
  item,
  onSaved,
  showGenres = true,
  showDate = true,
  compact = false
}: {
  item: MediaItem;
  onSaved?: () => void;
  showGenres?: boolean;
  showDate?: boolean;
  compact?: boolean;
}) {
  const [showDetail, setShowDetail] = useState(false);
  const [showEdit, setShowEdit] = useState(false);

  const formattedDate = item.dateWatched ? new Date(item.dateWatched).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    year: 'numeric'
  }) : null;

  return (
    <>
      <div className={`media-card ${compact ? 'compact-card' : ''}`}>
        <div
          className="media-card-poster-wrap"
          onClick={() => setShowDetail(true)}
          role="button"
          tabIndex={0}
        >
          <Poster 
            name={item.name} 
            src={item.cover} 
            tag={item.status} 
            type={item.type} 
          />
          <button 
            type="button" 
            className="media-card-edit-btn" 
            onClick={(e) => {
              e.stopPropagation();
              setShowEdit(true);
            }}
            title="Edit item in Notion"
            aria-label="Edit item"
          >
            <Pencil size={13} />
          </button>
        </div>

        <div
          className="media-card-body"
          onClick={() => setShowDetail(true)}
          role="button"
          tabIndex={0}
        >
          <div className="media-card-title" title={item.name}>
            {item.name}
          </div>

          <div className="media-card-meta">
            <span className="media-type-tag">{item.type || 'Movie'}</span>
            {item.rating ? (
              <span className="media-rating-stars">
                {Array.from({ length: 5 }).map((_, i) => (
                  <Star
                    key={i}
                    size={10}
                    className={i < item.rating! ? 'star-filled' : 'star-empty'}
                    fill={i < item.rating! ? 'currentColor' : 'none'}
                  />
                ))}
              </span>
            ) : null}
          </div>

          {showDate && formattedDate && (
            <div className="media-card-date">
              <Calendar size={11} /> {formattedDate}
            </div>
          )}

          {showGenres && item.genres && item.genres.length > 0 && (
            <div className="media-card-genres">
              {item.genres.slice(0, 2).map((g) => (
                <span key={g} className="card-genre-pill">{g}</span>
              ))}
              {item.genres.length > 2 && (
                <span className="card-genre-more">+{item.genres.length - 2}</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Detail Modal */}
      {showDetail && (
        <MediaDetailModal
          item={item}
          onClose={() => setShowDetail(false)}
          onSaved={() => {
            onSaved?.();
          }}
        />
      )}

      {/* Direct Edit Modal */}
      {showEdit && (
        <EditModal 
          item={item} 
          onClose={() => setShowEdit(false)} 
          onSaved={() => {
            onSaved?.();
            setShowEdit(false);
          }} 
        />
      )}
    </>
  );
}
