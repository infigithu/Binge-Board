'use client';
import {useState} from 'react';
import {Film, Tv} from 'lucide-react';

export function Poster({
  name,
  src,
  tag,
  type,
  aspectRatio = '2/3'
}: {
  name: string;
  src?: string | null;
  tag?: string | null;
  type?: string | null;
  aspectRatio?: string;
}) {
  const [imgErr, setImgErr] = useState(false);
  const isTv = type?.toLowerCase().includes('series') || type?.toLowerCase().includes('tv') || type?.toLowerCase().includes('anime');
  const hasCover = src && !imgErr;

  return (
    <div className="poster" style={{ aspectRatio }}>
      {hasCover ? (
        <img 
          src={src} 
          alt={name} 
          onError={() => setImgErr(true)} 
          loading="lazy" 
        />
      ) : (
        <div className="fallback-poster">
          <div className="fallback-icon">
            {isTv ? <Tv size={28} strokeWidth={1.5} /> : <Film size={28} strokeWidth={1.5} />}
          </div>
          <div className="fallback-title">{name}</div>
        </div>
      )}
      {tag && <span className={`badge badge-${tag.toLowerCase().replace(/[^a-z0-9]/g, '-')}`}>{tag}</span>}
    </div>
  );
}

