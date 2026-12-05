import fs from 'fs';
import path from 'path';

const envPath = path.resolve(process.cwd(), '.env.local');
const envContent = fs.readFileSync(envPath, 'utf8');
envContent.split('\n').forEach((line) => {
  const trimmed = line.trim();
  if (trimmed && !trimmed.startsWith('#')) {
    const [key, ...rest] = trimmed.split('=');
    const val = rest.join('=').replace(/(^["']|["']$)/g, '');
    if (key) process.env[key] = val;
  }
});

const NOTION_API_KEY = process.env.NOTION_API_KEY;
const PARENT_PAGE_ID = process.env.NOTION_PARENT_PAGE_ID;
if (!NOTION_API_KEY || !PARENT_PAGE_ID) {
  console.error('Set NOTION_API_KEY and NOTION_PARENT_PAGE_ID in .env.local first.');
  process.exit(1);
}

async function nfetch(path, method = 'GET', body = null, version = '2022-06-28') {
  const res = await fetch(`https://api.notion.com/v1${path}`, {
    method,
    headers: {
      'Authorization': `Bearer ${NOTION_API_KEY}`,
      'Notion-Version': version,
      'Content-Type': 'application/json',
    },
    body: body ? JSON.stringify(body) : null,
  });

  const json = await res.json();
  if (!res.ok) {
    throw new Error(`Notion error ${res.status}: ${JSON.stringify(json, null, 2)}`);
  }
  return json;
}

async function setup() {
  console.log('1. Creating Database 1: "Collections" in parent page', PARENT_PAGE_ID);

  const collectionsDb = await nfetch('/databases', 'POST', {
    parent: {
      type: 'page_id',
      page_id: PARENT_PAGE_ID,
    },
    title: [
      {
        type: 'text',
        text: { content: 'Collections' },
      },
    ],
    properties: {
      'Name': {
        title: {},
      },
      'TMDB ID': {
        number: { format: 'number' },
      },
      'Type': {
        select: {
          options: [
            { name: 'TV Series', color: 'purple' },
          ],
        },
      },
      'Poster': {
        url: {},
      },
      'Backdrop': {
        url: {},
      },
      'Overview': {
        rich_text: {},
      },
      'Total Seasons': {
        number: { format: 'number' },
      },
      'Total Episodes': {
        number: { format: 'number' },
      },
    },
  });

  console.log('✓ Collections Database Created!');
  console.log('Collections Database ID:', collectionsDb.id);

  console.log('\n2. Creating Database 2: "Episodes" with Relation to Collections...');
  const episodesDb = await nfetch('/databases', 'POST', {
    parent: {
      type: 'page_id',
      page_id: PARENT_PAGE_ID,
    },
    title: [
      {
        type: 'text',
        text: { content: 'Episodes' },
      },
    ],
    properties: {
      'Name': {
        title: {},
      },
      'TMDB Episode ID': {
        number: { format: 'number' },
      },
      'Season Number': {
        number: { format: 'number' },
      },
      'Episode Number': {
        number: { format: 'number' },
      },
      'Episode Name': {
        rich_text: {},
      },
      'Air Date': {
        date: {},
      },
      'Runtime': {
        number: { format: 'number' },
      },
      'Overview': {
        rich_text: {},
      },
      'Still Image': {
        url: {},
      },
      'Status': {
        select: {
          options: [
            { name: 'Unwatched', color: 'default' },
            { name: 'Watched', color: 'green' },
          ],
        },
      },
      'Watched Date': {
        date: {},
      },
      'Personal Rating': {
        number: { format: 'number' },
      },
      'Collection': {
        relation: {
          database_id: collectionsDb.id,
          single_property: {},
        },
      },
    },
  });

  console.log('✓ Episodes Database Created!');
  console.log('Episodes Database ID:', episodesDb.id);

  const cleanColId = collectionsDb.id.replace(/-/g, '');
  const cleanEpId = episodesDb.id.replace(/-/g, '');

  console.log('\n=============================================');
  console.log('SUCCESSFULLY CREATED BOTH DATABASES IN NOTION:');
  console.log(`NOTION_COLLECTIONS_DB_ID=${cleanColId}`);
  console.log(`NOTION_EPISODES_DB_ID=${cleanEpId}`);
  console.log('=============================================\n');

  // Also append to .env.local automatically if not already present
  let envRaw = fs.readFileSync(envPath, 'utf8');
  if (!envRaw.includes('NOTION_COLLECTIONS_DB_ID')) {
    envRaw += `\nNOTION_COLLECTIONS_DB_ID=${cleanColId}\nNOTION_EPISODES_DB_ID=${cleanEpId}\n`;
    fs.writeFileSync(envPath, envRaw);
    console.log('✓ Automatically updated .env.local with new database IDs!');
  }
}

setup().catch((e) => {
  console.error('Setup failed:', e);
});
