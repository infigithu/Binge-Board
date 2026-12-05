'use client';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import {
  Home, Film, Tv, Bookmark, Star, Clock, Layers, BarChart3
} from 'lucide-react';

const NAV_ITEMS = [
  ['/', 'Home', Home],
  ['/movies', 'Movies', Film],
  ['/series', 'Series', Tv],
  ['/watchlist', 'Watchlist', Bookmark],
  ['/ratings', 'Ratings', Star],
  ['/history', 'History', Clock],
  ['/collections', 'Collections', Layers],
  ['/stats', 'Statistics', BarChart3],
] as const;

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sidebar">
      <div className="brand">
        B<span>inge</span> Board
      </div>
      <div className="nav-label">Library</div>
      <nav className="nav">
        {NAV_ITEMS.map(([href, label, Icon]) => {
          const isActive = href === '/' ? pathname === '/' : pathname.startsWith(href);
          return (
            <Link
              key={href}
              href={href}
              className={isActive ? 'active' : ''}
            >
              <Icon size={17} />
              <span>{label}</span>
            </Link>
          );
        })}
      </nav>
      <div className="sidebar-bottom">
        Personal tracker · Notion synced
        <div style={{marginTop:6,fontSize:10,opacity:.7}}>Metadata &amp; images from TMDB. Not endorsed or certified by TMDB.</div>
      </div>
    </aside>
  );
}
