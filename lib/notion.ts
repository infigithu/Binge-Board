import {MediaItem} from './demo';
const API='https://api.notion.com/v1';
const VERSION='2026-03-11';
export const PROPERTY_ALIASES={title:['Name','Title'],date:['Date Watched','Date'],type:['Type'],status:['Status'],genres:['Genres'],rating:['My Rating','Rating'],cover:['Cover']};
function headers(){return {'Authorization':`Bearer ${process.env.NOTION_API_KEY}`,'Notion-Version':VERSION,'Content-Type':'application/json'};}
export function notionEnabled(){return !!process.env.NOTION_API_KEY&&!!process.env.NOTION_DATABASE_ID}
async function nfetch(path:string,init?:RequestInit){const r=await fetch(API+path,{...init,headers:{...headers(),...(init?.headers||{})},cache:'no-store'});if(!r.ok)throw new Error(`Notion ${r.status}: ${await r.text()}`);return r.json()}
export async function getDatabase(id:string){return nfetch(`/databases/${id}`)}
export async function getDataSourceId(dbId:string){const db=await getDatabase(dbId);const ds=db.data_sources?.[0];if(!ds?.id)throw new Error('No data source found in this Notion database. Share the database with your connection.');return ds.id}
function plainTitle(p:any){return p?.title?.map((x:any)=>x.plain_text||x.text?.content||'').join('')||''}
function text(p:any){return p?.rich_text?.map((x:any)=>x.plain_text||x.text?.content||'').join('')||''}
function valBy(props:any,names:string[]){for(const n of names){if(props[n])return props[n]}return Object.values(props).find((p:any)=>p?.type&&names.some(x=>x.toLowerCase()==x.toLowerCase()))}

export function parseRating(ratingProp:any):number|null{
  if(!ratingProp) return null;
  if(typeof ratingProp.number==='number') return ratingProp.number;
  const str=ratingProp.select?.name||ratingProp.status?.name||(ratingProp.rich_text?ratingProp.rich_text.map((x:any)=>x.plain_text||'').join(''):'');
  if(!str) return null;
  const stars=(str.match(/[★⭐]/g)||[]).length;
  if(stars>0) return stars;
  const num=parseFloat(str);
  if(!isNaN(num)&&num>=1&&num<=10) return Math.round(num);
  return null;
}

let genreMapCache: Record<string, string> | null = null;

export async function getGenreMap(): Promise<Record<string, string>> {
  if (genreMapCache) return genreMapCache;
  try {
    const dsId = await getDataSourceId(process.env.NOTION_DATABASE_ID!);
    const ds = await nfetch(`/data_sources/${dsId}`);
    const genreProp = ds.properties?.Genres || Object.values(ds.properties || {}).find((p: any) => p?.name === 'Genres');
    const relDsId = genreProp?.relation?.data_source_id;
    if (relDsId) {
      const r = await nfetch(`/data_sources/${relDsId}/query`, { method: 'POST', body: JSON.stringify({ page_size: 100 }) });
      const map: Record<string, string> = {};
      for (const p of r.results || []) {
        const titleProp = Object.values(p.properties || {}).find((x: any) => x?.type === 'title');
        const name = plainTitle(titleProp);
        if (name) map[p.id] = name;
      }
      genreMapCache = map;
      return map;
    }
  } catch {}
  return {};
}

export function parsePage(page:any, genreMap?: Record<string, string>):MediaItem{
  const p=page.properties||{};
  const titleProp=PROPERTY_ALIASES.title.map(n=>p[n]).find(Boolean)||Object.values(p).find((x:any)=>x?.type==='title');
  const dateProp=PROPERTY_ALIASES.date.map(n=>p[n]).find(Boolean);
  const typeProp=PROPERTY_ALIASES.type.map(n=>p[n]).find(Boolean);
  const statusProp=PROPERTY_ALIASES.status.map(n=>p[n]).find(Boolean);
  const genreProp=PROPERTY_ALIASES.genres.map(n=>p[n]).find(Boolean);
  const ratingProp=PROPERTY_ALIASES.rating.map(n=>p[n]).find(Boolean);
  const coverProp=PROPERTY_ALIASES.cover.map(n=>p[n]).find(Boolean);
  
  const rawGenres = genreProp?.multi_select?.map((x:any)=>x.name) || 
    genreProp?.relation?.map((x:any)=> (genreMap && genreMap[x.id]) ? genreMap[x.id] : x.id) || [];
  
  // Filter out raw UUIDs if they couldn't be resolved to names
  const cleanGenres = rawGenres.filter((g: string) => !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}/i.test(g));

  return {
    id:page.id,
    name:plainTitle(titleProp),
    dateWatched:dateProp?.date?.start||null,
    type:typeProp?.select?.name||typeProp?.status?.name||null,
    status:statusProp?.status?.name||statusProp?.select?.name||null,
    genres:cleanGenres,
    rating:parseRating(ratingProp),
    cover:coverProp?.files?.[0]?.file?.url||coverProp?.files?.[0]?.external?.url||null,
    url:page.url,
    editedAt:page.last_edited_time
  };
}

export async function queryItems():Promise<MediaItem[]>{
  if(!notionEnabled())return [];
  const ds=await getDataSourceId(process.env.NOTION_DATABASE_ID!);
  const genreMap = await getGenreMap();
  let cursor:string|undefined;
  const out:MediaItem[]=[];
  do{
    const body:any={page_size:100};
    if(cursor)body.start_cursor=cursor;
    const r=await nfetch(`/data_sources/${ds}/query`,{method:'POST',body:JSON.stringify(body)});
    out.push(...r.results.map((p: any) => parsePage(p, genreMap)));
    cursor=r.has_more?r.next_cursor:undefined;
  }while(cursor);
  return out;
}

function findProp(props:any,names:string[],type?:string){
  for(const n of names){
    const p=props[n];
    if(p && (!type || p.type===type)) return n;
  }
  if(type) return Object.entries(props).find(([,v]:any)=>v?.type===type)?.[0] as string|undefined;
  return undefined;
}

export async function updateItem(id:string,changes:any){
  if(!notionEnabled()) throw new Error('Notion is not configured');
  const page=await nfetch(`/pages/${id}`);
  const props=page.properties;
  const body:any={properties:{}};

  const title=findProp(props,PROPERTY_ALIASES.title,'title')||findProp(props,PROPERTY_ALIASES.title);
  const date=findProp(props,PROPERTY_ALIASES.date,'date')||findProp(props,PROPERTY_ALIASES.date);
  const type=findProp(props,PROPERTY_ALIASES.type);
  const status=findProp(props,PROPERTY_ALIASES.status);
  const genres=findProp(props,PROPERTY_ALIASES.genres);
  const rating=findProp(props,PROPERTY_ALIASES.rating);

  if(changes.name!==undefined&&title) body.properties[title]={title:[{text:{content:changes.name}}]};
  if(changes.dateWatched!==undefined&&date) body.properties[date]={date:changes.dateWatched?{start:changes.dateWatched}:null};
  if(changes.type!==undefined&&type){
    const tp=props[type];
    body.properties[type]=tp?.type==='status'?{status:changes.type?{name:changes.type}:null}:{select:changes.type?{name:changes.type}:null};
  }
  if(changes.status!==undefined&&status){
    const sp=props[status];
    body.properties[status]=sp?.type==='status'?{status:changes.status?{name:changes.status}:null}:{select:changes.status?{name:changes.status}:null};
  }
  if(changes.rating!==undefined&&rating){
    const rp=props[rating];
    if(rp?.type==='number'){
      body.properties[rating]={number:changes.rating===null||changes.rating===''?null:Number(changes.rating)};
    }else if(rp?.type==='select'){
      if(changes.rating===null||changes.rating===''||Number(changes.rating)===0){
        body.properties[rating]={select:null};
      }else{
        const rNum=Number(changes.rating);
        let optionName:string|undefined;
        try{
          const dsId=await getDataSourceId(process.env.NOTION_DATABASE_ID!);
          const ds=await nfetch(`/data_sources/${dsId}`);
          const options:any[]=ds.properties?.[rating]?.select?.options||[];
          const match=options.find((opt:any)=>{
            const stars=(opt.name.match(/[★⭐]/g)||[]).length;
            if(stars===rNum) return true;
            const n=parseFloat(opt.name);
            if(!isNaN(n)&&Math.round(n)===rNum) return true;
            if(opt.name===String(rNum)) return true;
            return false;
          });
          if(match) optionName=match.name;
        }catch{}
        if(!optionName){
          optionName='★'.repeat(rNum)+'☆'.repeat(5-rNum);
        }
        body.properties[rating]={select:{name:optionName}};
      }
    }else if(rp?.type==='status'){
      body.properties[rating]={status:changes.rating===null||changes.rating===''?null:{name:String(changes.rating)}};
    }
  }
  if(changes.genres!==undefined&&genres){
    const gp=props[genres];
    if(gp?.type==='multi_select') body.properties[genres]={multi_select:changes.genres.map((name:string)=>({name}))};
    else if(gp?.type==='relation') body.properties[genres]={relation:changes.genres.map((id:string)=>({id}))};
  }

  return nfetch(`/pages/${id}`,{method:'PATCH',body:JSON.stringify(body)});
}

export async function createItem(input:any){
  if(!notionEnabled()) throw new Error('Notion is not configured');
  
  // 1. Duplicate check: verify title does not already exist
  const existingItems = await queryItems();
  const trimmedName = (input.name || '').trim().toLowerCase();
  if(existingItems.some(x => x.name.trim().toLowerCase() === trimmedName)){
    throw new Error('This title is already in your library.');
  }

  const ds = await getDataSourceId(process.env.NOTION_DATABASE_ID!);
  const schema = await nfetch(`/data_sources/${ds}`);
  const props = schema.properties;
  const body:any = { parent: { data_source_id: ds }, properties: {} };

  // Title
  const title = findProp(props, PROPERTY_ALIASES.title, 'title') || findProp(props, PROPERTY_ALIASES.title);
  if(!title) throw new Error('No title property found in Notion database');
  body.properties[title] = { title: [{ text: { content: input.name } }] };

  // Status
  const status = findProp(props, PROPERTY_ALIASES.status);
  if(status && input.status){
    const sp = props[status];
    body.properties[status] = sp?.type === 'status' ? { status: { name: input.status } } : { select: { name: input.status } };
  }

  // Type
  const type = findProp(props, PROPERTY_ALIASES.type);
  if(type && input.type){
    const tp = props[type];
    body.properties[type] = tp?.type === 'status' ? { status: { name: input.type } } : { select: { name: input.type } };
  }

  // Date Watched
  const date = findProp(props, PROPERTY_ALIASES.date, 'date') || findProp(props, PROPERTY_ALIASES.date);
  if(date && input.dateWatched){
    body.properties[date] = { date: { start: input.dateWatched } };
  }

  // My Rating
  const rating = findProp(props, PROPERTY_ALIASES.rating);
  if(rating && input.rating !== undefined && input.rating !== null && input.rating !== ''){
    const rp = props[rating];
    const rNum = Number(input.rating);
    if(rNum > 0){
      if(rp?.type === 'number'){
        body.properties[rating] = { number: rNum };
      }else if(rp?.type === 'select'){
        const options: any[] = rp?.select?.options || [];
        const match = options.find((opt: any) => {
          const stars = (opt.name.match(/[★⭐]/g) || []).length;
          if(stars === rNum) return true;
          const n = parseFloat(opt.name);
          if(!isNaN(n) && Math.round(n) === rNum) return true;
          if(opt.name === String(rNum)) return true;
          return false;
        });
        const optionName = match ? match.name : ('★'.repeat(rNum) + '☆'.repeat(5 - rNum));
        body.properties[rating] = { select: { name: optionName } };
      }else if(rp?.type === 'status'){
        body.properties[rating] = { status: { name: String(rNum) } };
      }
    }
  }

  // Cover (Files & media)
  const cover = findProp(props, PROPERTY_ALIASES.cover, 'files') || findProp(props, PROPERTY_ALIASES.cover);
  if(cover && input.cover){
    body.properties[cover] = { files: [{ type: 'external', name: 'TMDB poster', external: { url: input.cover } }] };
  }

  try {
    return await nfetch('/pages', { method: 'POST', body: JSON.stringify(body) });
  } catch (err: any) {
    // If cover property is not supported or failed, retry without cover
    if (cover && body.properties[cover]) {
      delete body.properties[cover];
      return await nfetch('/pages', { method: 'POST', body: JSON.stringify(body) });
    }
    throw err;
  }
}

export async function deleteItem(id: string) {
  if (!notionEnabled()) throw new Error('Notion is not configured');
  return nfetch(`/pages/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ archived: true }),
  });
}

export async function getMCU(): Promise<any[]> {
  if (!process.env.NOTION_API_KEY || !process.env.NOTION_MCU_DATABASE_ID) return [];
  try {
    const ds = await getDataSourceId(process.env.NOTION_MCU_DATABASE_ID);
    const r = await nfetch(`/data_sources/${ds}/query`, { method: 'POST', body: JSON.stringify({ page_size: 100 }) });
    return r.results.map((p: any) => {
      const props: Record<string, any> = p.properties || {};
      const propList: any[] = Object.values(props);
      const title = propList.find((x: any) => x?.type === 'title');
      const phase = propList.find((x: any) => x?.type === 'select');
      const status = propList.find((x: any) => x?.type === 'status' || (x?.type === 'select' && x !== phase));
      const date = propList.find((x: any) => x?.type === 'date');
      return {
        id: p.id,
        name: plainTitle(title),
        phase: phase?.select?.name || '',
        status: status?.status?.name || status?.select?.name || '',
        date: date?.date?.start || null,
      };
    });
  } catch {
    return [];
  }
}


