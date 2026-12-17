// Run with Node 24+: node _tools/sync-footprints.cjs "D:\001 赛博足迹"
const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const { DatabaseSync } = require('node:sqlite');
const { buildAtlas, writeAtlas, regionFile } = require('./atlas-data.cjs');

if (!process.argv[2]) throw new Error('Pass the directory containing the Cyber Footprints project.');
const source = path.resolve(process.argv[2]);
const site = path.resolve(__dirname, '..');
// A guide can only be rendered from a work and scenes in the personal website export.
const itineraries = [
  {
    key: 'far-from-home', id: 'movie-26931786', type: 'film', role: 'story',
    zh: '彼得的欧洲行', en: 'Peter’s European trip',
    scopeZh: '选取欧洲段的四座城市，跟随彼得和同学从水城走到泰晤士河畔。',
    scopeEn: 'Four cities from Peter’s school trip, from the canals of Venice to the Thames.',
    stops: [
      ['venice', '威尼斯', 'Venice', 'Peter’s class arrives in Venice as the Water Elemental attacks.'],
      ['prague', '布拉格', 'Prague', 'The class is diverted to Prague, where the Fire Elemental appears.'],
      ['berlin', '柏林', 'Berlin', 'Peter goes to Berlin to warn Fury and is drawn into Beck’s illusion.'],
      ['london', '伦敦', 'London', 'Happy brings Peter to London, where Beck stages his final drone attack.']
    ]
  },
  {
    key: 'joan-of-arc', id: 'game-age-of-empires-2', type: 'game', role: 'mission', campaign: '圣女贞德',
    zh: '圣女贞德战役', en: 'The Joan of Arc campaign',
    scopeZh: '按六个关卡的顺序，读从沃库勒尔出发到卡斯蒂永收尾的故事。最后一关发生在贞德去世之后。',
    scopeEn: 'Follow six scenarios from Vaucouleurs to Castillon. The final battle takes place after Joan’s death.',
    stops: [
      ['vaucouleurs', '沃库勒尔', 'Vaucouleurs', 'The opening scenario begins in Vaucouleurs. Joan sets out to see the Dauphin at Chinon.'],
      ['chinon', '希农城堡', 'Chinon Castle', 'Chinon is the destination of Joan’s escort mission in the opening scenario.'],
      ['orleans', '奥尔良', 'Orléans', 'The second scenario follows Joan’s part in relieving the siege of Orléans.'],
      ['loire', '卢瓦尔河谷', 'Loire Valley', 'French forces move along the Loire to retake a series of strongholds. The marker represents the valley.'],
      ['reims', '兰斯', 'Reims', 'The fourth scenario follows the Dauphin’s journey to Reims for his coronation.'],
      ['paris', '巴黎', 'Paris', 'The fifth scenario brings the attack on Paris and Joan’s capture at Compiègne into one chapter.'],
      ['compiegne', '贡比涅', 'Compiègne', 'The fifth scenario also draws on Joan’s capture at Compiègne.'],
      ['castillon', '卡斯蒂永', 'Castillon', 'After Joan’s death, the campaign moves to Castillon near the end of the Hundred Years’ War.']
    ]
  }
];

function readRoutes(atlas) {
  const eligible = new Map(atlas.works.map(work => [work.id, work]));
  return itineraries.flatMap(route => {
    const work = eligible.get(route.id);
    if (work?.type !== route.type) return [];
    const scenes = atlas.shards[work.part][work.id].scenes;
    const stops = route.stops.flatMap(([key, zh, en, noteEn]) => {
      const matches = scenes.filter(s => s.zh === zh && s.role === route.role && s.lat != null && s.note &&
        (!route.campaign || s.campaign === route.campaign));
      if (matches.length !== 1) return [];
      const s = matches[0];
      return [{ key, i:s.i, zh, en, lat:s.lat, lng:s.lng, noteZh:s.note, noteEn:s.noteEn || noteEn,
        url:s.url, mission:s.num || null }];
    });
    if (!stops.length) return [];
    return [{ key: route.key, id:work.id, campaign:route.campaign, type: work.type, titleZh:work.zh, titleEn:work.en || work.zh,
      zh: route.zh, en: route.en, scopeZh: route.scopeZh, scopeEn: route.scopeEn, stops }];
  });
}

function writeMap() {
  const mapDir = path.join(source, 'assets/map');
  const script = fs.readFileSync(path.join(mapDir, 'geography.js'), 'utf8');
  const data = JSON.parse(script.split('window.ATLAS_GEOGRAPHY = ')[1].trim().replace(/;$/, ''));
  const lands = data.world.features.map(f => f.geometry);
  const adminIndex = fs.readFileSync(path.join(mapDir, 'admin1/index.js'), 'utf8');
  const { labels, bundles } = JSON.parse(adminIndex.slice(adminIndex.indexOf(',') + 1, adminIndex.lastIndexOf(')')));
  const codes = data.world.features.map(f => f.properties.code);
  const centres = new Map(labels.map(r => [r.code, r.label]));
  const regionIndex = [];
  const groups = Array.from({ length: 16 }, () => ({}));
  for (const { code, boxes } of bundles) {
    if (!/^[A-Z]{3}$/.test(code) || !boxes?.length) continue;
    const file = path.join(mapDir, 'admin1', code + '.js');
    if (!fs.existsSync(file)) continue;
    const raw = fs.readFileSync(file, 'utf8');
    const features = JSON.parse(raw.slice(raw.indexOf(',') + 1, raw.lastIndexOf(')')));
    if (!features.length) continue;
    const [west,south,east,north] = boxes[0];
    const [lat,lon] = centres.get(code) || [(south+north)/2, (west+east)/2];
    const part = 4 * Math.min(3, Math.floor((lat+90)/45)) + Math.min(3, Math.floor((lon+180)/90));
    groups[part][code] = features.map(f => [f.geometry, f.properties.zh, f.properties.en]);
    regionIndex.push({ code, boxes, part });
  }
  if (!lands.length || !regionIndex.length) throw new Error('Incomplete basemap.');
  groups.forEach((group, i) => save('assets/footprints/data/' + regionFile(i),
    'window.FootprintData = window.FootprintData || {};\nwindow.FootprintData.regions' + i.toString(16) + ' = ' + JSON.stringify(group) + ';\n'));
  save('assets/footprints/land.js', '/* Natural Earth · public domain · https://www.naturalearthdata.com/ */\n'
    + 'window.FootprintLand = ' + JSON.stringify({ lands, regionIndex, codes, labels:labels.map(r=>[r.code,r.zh,r.en,r.label,r.min]) }) + ';\n');
}

function save(relative, contents) {
  const file = path.join(site, relative);
  const bytes = Buffer.from(contents);
  if (fs.existsSync(file) && fs.readFileSync(file).equals(bytes)) return;
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const temp = file + '.' + randomUUID() + '.tmp';
  try { fs.writeFileSync(temp, bytes); fs.renameSync(temp, file); }
  finally { if (fs.existsSync(temp)) fs.unlinkSync(temp); }
}

const db = new DatabaseSync(path.join(source, 'data/footprints.sqlite'), { readOnly: true });
let atlas;
try {
  db.exec('BEGIN');
  atlas = buildAtlas(db, source);
  db.exec('COMMIT');
} finally { db.close(); }
const shelf = atlas.works.map(({id,type,zh,en,year}) => ({id,type,zh,en,year}));
save('_data/footprint_shelf.json', JSON.stringify(shelf) + '\n');
save('_data/footprint_routes.json', JSON.stringify(readRoutes(atlas), null, 2) + '\n');
writeAtlas(atlas, source, site, save);
writeMap();
if (!process.argv.includes('--data-only')) {
  for (const name of ['leaflet.css', 'leaflet.js']) {
    save('assets/footprints/' + name, fs.readFileSync(path.join(source, 'assets/vendor', name)));
  }
}
console.log('Synced ' + atlas.totals.film + ' watched films and series, ' + atlas.totals.game + ' played games and ' + atlas.totals.scenes + ' associated scenes.');
