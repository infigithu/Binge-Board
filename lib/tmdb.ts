const base=process.env.TMDB_BASE_URL||'https://api.themoviedb.org/3';
export function tmdbEnabled(){return !!process.env.TMDB_ACCESS_TOKEN}
export async function tmdb(path:string,params:Record<string,string>={}){if(!tmdbEnabled())throw new Error('TMDB_ACCESS_TOKEN is not configured');const url=new URL(base+path);Object.entries(params).forEach(([k,v])=>url.searchParams.set(k,v));const r=await fetch(url,{headers:{Authorization:`Bearer ${process.env.TMDB_ACCESS_TOKEN}`,'Content-Type':'application/json'},cache:'no-store'});if(!r.ok)throw new Error(`TMDB ${r.status}`);return r.json()}
