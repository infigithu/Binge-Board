# Binge Board — Design System (as implemented)

Dark, minimal, poster-first UI. All tokens live in `app/globals.css`.

## Colors
| Token | Value | Use |
|---|---|---|
| `--bg` | `#0b0c0f` | Page background |
| `--panel` | `#121419` | Cards, sidebar, modals |
| `--panel2` | `#17191f` | Raised/hover surfaces |
| `--line` | `#242731` | Borders, dividers |
| `--text` | `#f4f4f2` | Primary text |
| `--muted` | `#9a9da8` | Secondary text |
| `--accent` | `#d7ff5f` | Lime accent: primary buttons, active nav, progress |
| `--accent2` | `#9ebc36` | Darker accent |
| `--danger` | `#ff7272` | Errors, destructive actions |

## Typography
- Body: **DM Sans**, 15px / 1.5.
- Headings and numbers: **Space Grotesk**.
- Small uppercase "eyebrow" labels above modal and page titles.

## Layout
- App shell: fixed left **sidebar** (230px) plus a scrolling `.main` column.
- ≤ tablet: sidebar collapses to icons (62px). ≤ 640px: floating bottom nav bar.
- Nav: Home, Movies, Series, Watchlist, Ratings, History, Collections, Statistics (MCU at `/mcu`).
- Every page starts with a **Topbar** (title, subtitle, "Add" button).

## Components
- **Media card / Poster**: poster image with a rating and status overlay. Click opens the detail modal.
- **Modals**: centered `.modal` on a blurred `.modal-backdrop`. Header has an eyebrow, title and close icon button. Used for Add, Edit, Detail and Create Collection.
- **Collection card**: backdrop or poster, count badge, title, optional "Notion" badge, progress bar and an "Open" link. A **sync-pending card** (dashed-free, dimmed image, "Syncing" badge and an animated bar) shows while a TV series is written to Notion in the background.
- **Buttons**: `.btn` (outlined) and `.btn.primary` (accent fill). `.icon-btn` for icon-only.
- **Inputs**: dark fields with `--line` border; the accent shows on focus.
- **Icons**: `lucide-react`, 11–17px.

## Behavior
- Demo mode with sample data when no API keys are set.
- Long operations (Notion sync) run in the background and report progress in-place instead of blocking the UI.
