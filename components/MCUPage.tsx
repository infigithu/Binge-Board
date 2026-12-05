'use client';
import { useEffect, useMemo, useState } from 'react';
import { Check } from 'lucide-react';
import { Topbar } from './Topbar';

const PHASES: [string, string[]][] = [
  ['Phase 1', [
    'Iron Man', 'The Incredible Hulk', 'Iron Man 2', 'Thor',
    'Captain America: The First Avenger', 'The Avengers',
  ]],
  ['Phase 2', [
    'Iron Man 3', 'Thor: The Dark World', 'Captain America: The Winter Soldier',
    'Guardians of the Galaxy', 'Avengers: Age of Ultron', 'Ant-Man',
  ]],
  ['Phase 3', [
    'Captain America: Civil War', 'Doctor Strange', 'Guardians of the Galaxy Vol. 2',
    'Spider-Man: Homecoming', 'Thor: Ragnarok', 'Black Panther',
    'Avengers: Infinity War', 'Ant-Man and the Wasp', 'Captain Marvel', 'Avengers: Endgame',
  ]],
  ['Phase 4', [
    'WandaVision', 'The Falcon and the Winter Soldier', 'Loki', 'Black Widow',
    'What If...?', 'Shang-Chi and the Legend of the Ten Rings', 'Eternals',
    'Hawkeye', 'Spider-Man: No Way Home', 'Moon Knight',
    'Doctor Strange in the Multiverse of Madness', 'Ms. Marvel',
    'Thor: Love and Thunder', 'She-Hulk', 'Black Panther: Wakanda Forever',
  ]],
  ['Phase 5', [
    'Ant-Man and the Wasp: Quantumania', 'Guardians of the Galaxy Vol. 3',
    'Secret Invasion', 'Loki (Season 2)', 'The Marvels', 'Echo',
    'Deadpool & Wolverine', 'Agatha All Along', 'Captain America: Brave New World',
    'Daredevil: Born Again', 'Thunderbolts*',
  ]],
  ['Phase 6', [
    'The Fantastic Four: First Steps', 'Spider-Man: Brand New Day',
  ]],
];

export function MCUPage() {
  const [items, setItems] = useState<any[]>([]);

  useEffect(() => {
    fetch('/api/notion/mcu')
      .then((r) => r.json())
      .then((j) => { if (j.live) setItems(j.items); });
  }, []);

  const lookup = useMemo(
    () => new Map(items.map((x) => [x.name.toLowerCase(), x])),
    [items]
  );

  const totalDone = items.filter((x) => x.status === 'Watched').length;

  return (
    <>
      <Topbar title="MCU" subtitle="Release-order marathon tracker." />

      <div className="mcu-header">
        <div className="eyebrow">MARVEL CINEMATIC UNIVERSE</div>
        <h1>{totalDone ? `${totalDone} watched` : 'Your MCU journey'}</h1>
        <div className="muted">
          Synced from your Notion MCU database. Mark entries as Watched in Notion to track progress.
        </div>
      </div>

      {PHASES.map(([phase, names]) => {
        const watchedCount = names.filter(
          (n) => lookup.get(n.toLowerCase())?.status === 'Watched'
        ).length;
        return (
          <div className="phase" key={phase}>
            <div className="phase-head">
              <strong>{phase}</strong>
              <span className="muted">{watchedCount} / {names.length}</span>
            </div>
            <div className="phase-body">
              {names.map((n) => {
                const watched = lookup.get(n.toLowerCase())?.status === 'Watched';
                return (
                  <div className={`mcu-item${watched ? ' done' : ''}`} key={n}>
                    {watched && <Check size={13} aria-label="Watched" />}
                    {n}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </>
  );
}
