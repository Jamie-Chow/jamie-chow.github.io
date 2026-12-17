const path = require('node:path');
const fs = require('node:fs');
const { createHash } = require('node:crypto');
const { execFileSync } = require('node:child_process');

const parts = 16;
const sheets = 64;
const folder = 'assets/footprints/data/';
const partFile = n => 'works-' + n.toString(16) + '.js';
const regionFile = n => 'regions-' + n.toString(16) + '.js';
const artFile = n => 'covers-' + n.toString(16).padStart(2, '0') + '.webp';
const dataFiles = ['_data/footprint_shelf.json', '_data/footprint_routes.json', '_data/footprint_overview.json','assets/footprints/land.js',
  ...['index.js', 'places.js', 'lenses.js', 'world.webp','featured.webp',
    ...Array.from({ length: parts }, (_, i) => partFile(i)),
    ...Array.from({ length: parts }, (_, i) => regionFile(i)),
    ...Array.from({ length: sheets }, (_, i) => artFile(i))].map(name => folder + name)];
const roles = new Map(Object.entries({ '故事地':'story','节目现场':'live','书中地点':'book','关卡地点':'mission',
  '取景地':'filming','虚构地点':'fiction','星际地点':'space' }));
const highlights = {
  film: ['movie-1872133','movie-2210001','movie-1889243','movie-26200198','movie-36185502','movie-34874646'],
  game: ['game-age-of-empires-2','game-red-alert-2','game-cod-infinite-warfare','game-w30','game-cod-black-ops-cold-war','game-w15']
};

function publicUrl(value) {
  try {
    const u = new URL(value);
    if (!['https:', 'http:'].includes(u.protocol) || u.username || u.password || u.port ||
        !/^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}$/i.test(u.hostname) ||
        /\.(?:local|internal|localhost|test|invalid)$/i.test(u.hostname)) return '';
    if ([...u.searchParams.keys()].some(key => /token|signature|password|api.?key|^auth$/i.test(key))) return '';
    return u.href;
  } catch { return ''; }
}
function plain(value) {
  if (Array.isArray(value)) return value.map(plain).filter(Boolean).join(' / ');
  if (typeof value !== 'string') return '';
  const text = value.replace(/\s+/gu, ' ').trim();
  return /(?:file|zotero):\/\/|[a-z]:\\|\\\\[^\\]+\\/i.test(text) ? '' : text;
}
function trimmed(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([,v]) => v !== '' && v != null && !(Array.isArray(v) && !v.length)));
}
function script(key, data) { return 'window.FootprintData = window.FootprintData || {};\nwindow.FootprintData.' + key + ' = ' + JSON.stringify(data) + ';\n'; }

function buildAtlas(db, source) {
  const model = require(path.join(source, 'app/model.js'));
  const timelines = require(path.join(source, 'app/timeline.js'));
  const labelsFile = fs.readFileSync(path.join(source, 'app/place-labels.js'), 'utf8');
  const labels = JSON.parse(labelsFile.split('globalThis.FOOTPRINT_PLACE_LABELS = ')[1].trim().replace(/;$/, ''));
  const records = new Map(), groups = new Map(), stars = [], campaigns = [], images = [];
  const shards = Array.from({length: parts}, () => ({}));
  // The source view applies status edits to imports and includes manually added works.
  // Select membership here, before constructing any website index, image or map.
  const completed = db.prepare(`
    SELECT DISTINCT c.work_id AS id, w.type, w.title, w.year, w.metadata, e.data AS edits
    FROM personal_collection AS c
    LEFT JOIN works AS w ON w.id = c.work_id
    LEFT JOIN work_edits AS e ON e.id = c.work_id
    WHERE c.status = 'done' AND COALESCE(json_extract(e.data,'$.type'), w.type) IN ('film','game')
    ORDER BY c.work_id`);
  for (const row of completed.iterate()) {
    const original = {...JSON.parse(row.metadata || '{}'), title:row.title, year:row.year, type:row.type};
    const changes = JSON.parse(row.edits || '{}');
    const m = {...original, ...changes};
    const names = model.workLanguages(original, changes);
    const zh = plain(names.zh?.title) || plain(m.title), en = plain(names.en?.title) || plain(m.originalTitle);
    if (!zh && !en) continue;
    const id = /^(?:movie|game)-[a-z0-9-]+$/.test(row.id) ? row.id
      : 'entry-' + createHash('sha256').update(row.id).digest('hex').slice(0,20);
    const part = createHash('sha256').update(id).digest()[0] % parts;
    const work = trimmed({id, type:m.type, zh, en, year:plain(String(m.year ?? '')), part,
      by:plain(m.directors || m.creator), genre:plain(m.tags), region:plain(m.region), series:plain(m.series), sub:plain(m.subtype)});
    const detail = trimmed({url:publicUrl(m.url), zh:plain(names.zh?.summary), en:plain(names.en?.summary),
      edition:plain(m.edition), platform:plain(m.platform), publisher:plain(m.publisher)});
    detail.scenes = [];
    shards[part][id] = detail;
    records.set(row.id, {work,detail,period:m.storyPeriod,campaigns:new Map(),editedPlaces:changes.places});
    if (m.cover && model.cover(m.cover)) images.push([id,m.cover]);
  }
  const originalPlaces = db.prepare('SELECT position,name,role,latitude,longitude,metadata FROM places WHERE work_id=? ORDER BY position');
  function* selectedPlaces() {
    for (const [id,entry] of records) {
      if (Array.isArray(entry.editedPlaces)) {
        for (const [position, m] of entry.editedPlaces.entries()) {
          yield {entry,position, name:m.place, role:m.role, latitude:m.lat, longitude:m.lng, m};
        }
      } else {
        for (const row of originalPlaces.iterate(id)) yield {...row, entry, m:JSON.parse(row.metadata)};
      }
    }
  }
  for (const row of selectedPlaces()) {
    const {entry,m} = row, {work,detail} = entry, role = roles.get(row.role), url=publicUrl(m.url);
    if (!role || !url || m.pending) continue;
    const tr=m.translations?.en || {}, place=plain(row.name);
    if (!place) continue;
    const range=Boolean(m.countryCode || /国家|地区范围|代表点|区域范围|水域|群岛|山脉/.test(m.precision || ''));
    const englishPlace = place === '奉节县' ? 'Fengjie County' : plain(tr.place) || plain(labels[m.placeId]?.[0]);
    const loc=trimmed({i:row.position, role, zh:place, en:englishPlace,
      note:plain(m.note), noteEn:plain(tr.note), url, credit:plain(m.source), precision:plain(m.precision), country:plain(m.countryCode),
      campaign:plain(m.campaign), campaignEn:plain(tr.campaign), mission:plain(m.mission), missionEn:plain(tr.mission || m.originalTitle),
      num:m.missionNumber, year:Number.isInteger(m.storyYear) ? m.storyYear : null, system:plain(m.system), body:plain(m.body)});
    const lat=row.latitude, lng=row.longitude;
    if (!['fiction','space'].includes(role) && Number.isFinite(lat) && Number.isFinite(lng) && Math.abs(lat)<=90 && Math.abs(lng)<=180) {
      loc.lat=lat; loc.lng=lng;
      const key=[m.placeId || place,lat.toFixed(3),lng.toFixed(3),range].join('|');
      if (!groups.has(key)) groups.set(key,trimmed({zh:place,en:loc.en,lat,lng,area:range || null,refs:[]}));
      const group=groups.get(key);
      (group.refs ||= []).push([work.id,row.position,role]);
    }
    if (role==='space') stars.push(trimmed({work:work.id,i:row.position,zh:place,en:loc.en,system:loc.system,
      systemEn:plain(tr.system),body:loc.body,bodyEn:plain(tr.body),nature:plain(m.nature)}));
    if (loc.campaign && loc.mission) {
      if (!entry.campaigns.has(loc.campaign)) entry.campaigns.set(loc.campaign,{name:loc.campaign,en:loc.campaignEn, missions:new Set(),scenes:0});
      const c=entry.campaigns.get(loc.campaign); c.missions.add(String(loc.num ?? loc.mission)); c.scenes++;
    }
    detail.scenes.push(loc);
  }
  const works=[], places=[...groups.values()], totals={works:0,film:0,movie:0,tv:0,game:0,scenes:0,places:places.length,campaigns:0,missions:0,space:stars.length,posters:0};
  for (const {work,detail,period,campaigns:perWork} of records.values()) {
    const scenes=detail.scenes;
    if (scenes.length) work.scenes=scenes.length;
    const counts={earth:0,shot:0,space:0};
    for (const loc of scenes) {
      if (loc.role==='space') counts.space++;
      else if (loc.role==='filming') counts.shot++;
      else if (loc.lat!=null) counts.earth++;
    }
    for (const [k,v] of Object.entries(counts)) if (v) work[k]=v;
    for (const c of perWork.values()) {
      campaigns.push(trimmed({work:work.id,name:c.name,en:c.en,missions:c.missions.size,scenes:c.scenes}));
      totals.missions+=c.missions.size;
    }
    if (perWork.size) work.campaigns=perWork.size;
    const time=timelines.describe({year:work.year,storyPeriod:period,places:scenes.map(s=>({mission:s.mission,storyYear:s.year}))});
    if (time.spans.length) work.spans=time.spans;
    if (period?.fictional) work.fictional=true;
    works.push(work); totals[work.type]++; totals.scenes+=scenes.length;
    if (work.type==='film') {
      if (work.sub==='电影') totals.movie++;
      if (work.sub==='剧集') totals.tv++;
    }
  }
  totals.works=works.length; totals.campaigns=campaigns.length;
  return {works,places,stars,campaigns,shards,totals,images,periods:timelines.periods};
}

function writeAtlas(atlas, source, site, save) {
  const assets=path.join(site,folder);
  fs.mkdirSync(assets,{recursive:true});
  const byId=new Map(atlas.works.map(w=>[w.id,w]));
  const featured=Object.entries(highlights).flatMap(([type,preferred]) => {
    const available=atlas.works.filter(w=>w.type===type).map(w=>w.id);
    return [...new Set([...preferred.filter(id=>byId.get(id)?.type===type), ...available])].slice(0,6);
  });
  const python=process.env.FOOTPRINT_PYTHON || 'python';
  const art=JSON.parse(execFileSync(python,[path.join(__dirname,'footprint-art.py'),source,site],{
    input:JSON.stringify({images:atlas.images,featured,points:atlas.places.filter(p=>p.refs.some(r=>r[2]!=='filming')).map(p=>[p.lng,p.lat,p.refs.length])}),
    encoding:'utf8',env:{...process.env,PYTHONIOENCODING:'utf-8'},maxBuffer:8*1024*1024,windowsHide:true,timeout:600000}));
  for (const [id,slot] of Object.entries(art.slots)) if (byId.has(id)) byId.get(id).cover=slot;
  atlas.totals.posters=Object.keys(art.slots).length;
  const picks=featured.map(id=>byId.get(id)).filter(Boolean);
  const films=picks.filter(w=>w.type==='film');
  const movie=films.find(w=>w.sub==='电影') || films[0];
  const series=films.find(w=>w.sub==='剧集' && w!==movie);
  const home=new Set([movie,series,picks.find(w=>w.type==='game')].filter(Boolean));
  const overview={totals:atlas.totals,picks:picks.map(w=>{
    const slot=art.featured.indexOf(w.id);
    const view=w.campaigns?'campaigns':w.earth?'map':w.space?'space':'work';
    return trimmed({id:w.id,zh:w.zh,en:w.en,type:w.type,sub:w.sub,year:w.year,series:w.series,scenes:w.scenes,
      home:home.has(w)||null, view,
      image:slot>=0 ? 'featured.webp' : '',columns:6,rows:Math.ceil(art.featured.length/6),col:slot%6,row:Math.floor(slot/6)});
  })};
  overview.spotlights=[];
  for(const [id,match] of [['movie-1872133','奉节'],['movie-26931786','威尼斯'],['game-age-of-empires-2','奥尔良']]){
    const work=byId.get(id);if(!work)continue;
    const places=atlas.shards[work.part][id].scenes.filter(s=>s.lat!=null&&s.role!=='filming');
    const stop=places.find(s=>s.zh.includes(match))||places[0];if(!stop)continue;
    const fixedEn={'威尼斯':'Venice','奥尔良':'Orléans'};
    overview.spotlights.push({id,i:stop.i,titleZh:work.zh,titleEn:work.en||work.zh,placeZh:stop.zh,placeEn:fixedEn[stop.zh]||stop.en||stop.zh,
      x:((stop.lng*Math.cos(stop.lat*.54*Math.PI/180)+180)/360*100).toFixed(3),y:((83-stop.lat)/148*100).toFixed(3)});
  }
  save('_data/footprint_overview.json',JSON.stringify(overview)+'\n');
  save(folder+'index.js',script('index',{works:atlas.works,columns:art.columns,rows:art.rows,featured:picks.map(w=>w.id),featuredArt:art.featured,totals:atlas.totals,periods:atlas.periods}));
  save(folder+'places.js',script('places',atlas.places));
  save(folder+'lenses.js',script('lenses',{campaigns:atlas.campaigns,stars:atlas.stars}));
  atlas.shards.forEach((items,i)=>save(folder+partFile(i),script('part'+i.toString(16),items)));
}
module.exports={buildAtlas,writeAtlas,dataFiles,regionFile};
