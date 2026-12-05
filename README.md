# Binge Board

**A fast, dark, poster-first tracker for everything you watch, with your own Notion database as the backend.**

Most tracking apps lock your history inside their own service. Binge Board keeps your data in a Notion database you already own and puts a clean, responsive UI on top: search, filters, ratings, franchise and series collections with episode progress, and viewing statistics.

![Dashboard](docs/screenshots/dashboard.png)

## Try it in 30 seconds (no accounts needed)

```bash
git clone https://github.com/<your-username>/binge-board.git
cd binge-board
npm install
npm run dev
```

Open http://localhost:3000. With no API keys set, the app runs in **demo mode** with sample data, so you can explore every screen right away.

## Screenshots

| Movies | Series |
|---|---|
| ![Movies](docs/screenshots/movies.png) | ![Series](docs/screenshots/series.png) |

| Watchlist | Collections |
|---|---|
| ![Watchlist](docs/screenshots/watchlist.png) | ![Collections](docs/screenshots/collections.png) |

| Statistics | Mobile |
|---|---|
| ![Statistics](docs/screenshots/stats.png) | <img src="docs/screenshots/mobile.png" width="260" alt="Mobile layout"> |

## Tech stack

Next.js (App Router) · React 19 · TypeScript · Notion API (`@notionhq/client`) · TMDB API · lucide-react

## How it works

- **Notion as the database.** Items are read from and written to a Notion data source through Next.js API routes, so your token never reaches the browser.
- **TMDB for metadata.** Search, posters, backdrops, genres and episode lists come from TMDB.
- **Collections.** Add a franchise (for example the MCU) or a TV series. Syncing a series writes its episodes to Notion in the background, so you can keep using the app while it runs.
- **Graceful fallback.** No keys means demo data; the UI is identical.

## What is included

- Dashboard, Movies, Series, Watchlist, Ratings, History and MCU routes
- Search/filter/sort UI
- Edit Notion-backed items from the website
- Add items to the Notion media database
- TMDB search/details integration for poster/backdrop/metadata
- MCU page with a dedicated database hook
- Mock mode so the UI works before API credentials are added
- No authentication in v1 (single-user app; see the note under Deployment)

## 1. Install

```bash
npm install
```

## 2. Configure Notion

Create a Notion internal integration/connection with read + insert + update content capabilities. Share your **Movie Tracker (Database)** with that connection.

Copy `.env.example` to `.env.local` and set:

```env
NOTION_API_KEY=...
NOTION_DATABASE_ID=...
```

The app retrieves the database and resolves its child data source automatically. Notion's current API uses data sources for querying and creating rows.

For MCU, optionally set `NOTION_MCU_DATABASE_ID` to the MCU database ID.

For TV-series collections, set `NOTION_COLLECTIONS_DB_ID` and `NOTION_EPISODES_DB_ID`, or create them automatically: set `NOTION_PARENT_PAGE_ID` (a page shared with your integration) and run `node scripts/setup-notion-databases.mjs`. Syncing a series runs in the background, so you can keep using the app while episodes are written to Notion.

See `DESIGN.md` for the UI design system.

## 3. Optional TMDB

Create a TMDB API credential and set:

```env
TMDB_ACCESS_TOKEN=...
```

The app uses TMDB for search and metadata enrichment. TMDB requires attribution for non-commercial use; the sidebar footer carries the required attribution.

## 4. Run

```bash
npm run dev
```

Open http://localhost:3000.

Without credentials the app runs in demo mode using sample records. Once credentials are present, the same UI switches to live Notion/TMDB data.

## Notion mapping

The app is deliberately tolerant of your existing property names. It looks for:

- title: `Name` (or first title property)
- date: `Date Watched`
- type: `Type`
- status: `Status`
- genres: `Genres`
- rating: `My Rating`
- cover: `Cover`

If your schema changes, edit `lib/notion.ts`'s `PROPERTY_ALIASES`.

## Deployment

Vercel or Cloudflare can host the app on a free personal project tier. Add the same environment variables in the host dashboard. Do not put the Notion token in client-side code.

> **Security note:** v1 has no login. Anyone who can reach a deployed instance can read and edit the connected Notion database. Deploy it behind your host's access protection (for example Vercel password protection) or keep it local.

Optional: set `NEXT_PUBLIC_USER_NAME` to personalise the dashboard greeting.

## Attribution

This product uses the TMDB API but is not endorsed or certified by TMDB.

## License

MIT, see [LICENSE](LICENSE).
