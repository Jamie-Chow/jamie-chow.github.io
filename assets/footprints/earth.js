window.FootprintEarth = async function (app, params, alive) {
  'use strict';
  const {t,esc,number,heading,field,opt,link,fold,byId,panel,role,title}=app;
  const L=window.L, base=window.FootprintLand, all=app.data().places;
  const work=byId.get(params.get('work')), campaign=params.get('campaign')||'';
  const detail=work?await app.details(work):null;
  if(!alive())return;
  const sceneFor=new Map((detail?.scenes||[]).map(s=>[s.i,s]));
  const focus=params.has('scene')?sceneFor.get(Number(params.get('scene'))):null;
  const scoped=work ? all.filter(g=>g.refs.some(([id,i])=>id===work.id&&(!campaign||sceneFor.get(i)?.campaign===campaign))) : all;
  let layer=params.get('layer')||'story', query='', eligible=[], current=null, resize, active=true, listPage=0;
  const names=new Map((base.labels||[]).map(c=>[c[0],c]));
  const selectedName=g=>t(g.zh,g.en);
  panel.innerHTML=heading(work?title(work):t('我的故事地图','My story map'),work?(campaign||t('这部作品的地点和场景出处。','Places and scene sources for this work.')):
    t('金色标记来自我看过的影视和玩过的游戏。可以分别查看故事发生地与实际取景地，数字是该标记关联的场景数。','Gold markers trace the stories I’ve watched and games I’ve played. Switch layers to see filming locations. Each number counts linked scenes.'))+
    (work?'<div class="ca-actions">'+link('work/'+work.id,{},t('← 作品详情','← Work details'))+link('map',{},t('全部足迹地图','Map my collection'))+'</div>':'')+
    '<div class="ca-toolbar">'+field(t('地点或作品','Place or work'),'<input type="search" id="earth-q" placeholder="'+t('例如 北京、威尼斯、三峡好人','e.g. Beijing, Venice, Still Life')+'">',true)+
    field(t('图层','Layer'),'<select id="earth-layer">'+[['story',t('影视故事与游戏关卡','Screen and game settings')],['filming',t('取景地','Filming locations')],['both',t('全部地球场景','All Earth scenes')]].map(([k,n])=>opt(k,n,layer)).join('')+'</select>')+'</div>'+
    '<div class="ca-split"><div class="ca-mapbox"><div id="ca-map" aria-label="'+t('交互式作品地点地图','Interactive map of work locations')+'"></div><button type="button" class="ca-button ca-mapreset">'+t('地图全览','Fit map')+'</button><p class="ca-count" id="earth-count" role="status"></p></div><aside class="ca-aside" id="earth-list"></aside></div>';
  const map=L.map('ca-map',{preferCanvas:true,zoomSnap:.25,minZoom:0,maxZoom:12,scrollWheelZoom:false,zoomAnimation:false,fadeAnimation:false,
    maxBounds:[[-85,-205],[85,205]],maxBoundsViscosity:.8});
  const markers=L.layerGroup(), routes=L.layerGroup(), labels=L.layerGroup(), areas=L.layerGroup();
  map.createPane('ca-land').style.zIndex=370;map.createPane('ca-regions').style.zIndex=380;
  L.geoJSON({type:'GeometryCollection',geometries:base.lands},{pane:'ca-land',interactive:false,style:{color:'#68818a',weight:.8,fillColor:'#354f56',fillOpacity:1}}).addTo(map);
  const admin=L.layerGroup().addTo(map), regionLayers=new Map();
  let regionRevision=0;
  async function showRegions(bounds) {
    const revision=++regionRevision;
    const visible=map.getZoom()<5 ? [] : (base.regionIndex||[]).filter(region =>
      region.boxes.some(([w,s,e,n]) => bounds.intersects([[s,w],[n,e]])));
    const wanted=new Set(visible.map(region => region.code));
    for (const [code,layer] of regionLayers) if (!wanted.has(code)) admin.removeLayer(layer);
    if (!visible.length) return;
    const parts=new Set(visible.map(region => region.part.toString(16)));
    await Promise.allSettled(Array.from(parts, part => app.load('data/regions-'+part+'.js')));
    if (!active || revision!==regionRevision) return;
    for (const {code,part} of visible) {
      if (!regionLayers.has(code)) {
        const rows=app.data()['regions'+part.toString(16)]?.[code];
        if (!rows) continue;
        const layer=L.layerGroup();
        for (const [geometry,zh,en] of rows) {
          const name=document.createElement('span');name.textContent=t(zh,en);
          L.geoJSON(geometry,{pane:'ca-regions',style:{fill:false,color:'#a1b0af',weight:.9,dashArray:'3 4'}})
            .bindTooltip(name,{sticky:true}).addTo(layer);
        }
        regionLayers.set(code,layer);
      }
      admin.addLayer(regionLayers.get(code));
    }
  }
  map.attributionControl.setPrefix(false);
  map.attributionControl.addAttribution('<a href="https://www.naturalearthdata.com/">Natural Earth</a> · <a href="https://www.geonames.org/">GeoNames</a> (<a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>) · <a href="https://www.wikidata.org/">Wikidata</a>');
  L.control.scale({imperial:false,maxWidth:85}).addTo(map);
  const aside=panel.querySelector('#earth-list');
  const point=g=>[g.lat,g.lng];
  function fit() {
    if (eligible.length&&(work||query)) map.fitBounds(L.latLngBounds(eligible.map(point)),{padding:[30,35],maxZoom:8,animate:false});
    else map.fitBounds([[-45,-158],[68,165]],{padding:[2,4],maxZoom:3,animate:false});
  }
  function countryShape(loc,zoom) {
    const index=base.codes?.indexOf(loc?.country)??-1;if(index<0)return;
    const shape=L.geoJSON(base.lands[index],{interactive:false,style:{color:'#eed391',weight:2,fillColor:'#d6ac65',fillOpacity:.18}}).addTo(areas);
    if(zoom) map.fitBounds(shape.getBounds(),{padding:[22,22],maxZoom:6,animate:false});
  }
  function list(group=current) {
    aside.innerHTML='';
    if(group) {
      const refs=group.refs, slice=refs.slice(listPage*16,listPage*16+16);
      aside.innerHTML='<button id="earth-back" class="ca-button" type="button">'+t('← 地点索引','← Place index')+'</button><h3>'+esc(selectedName(group))+'</h3><p class="ca-count">'+number(refs.length)+' '+t('条场景记录','scene records')+(group.area?' · '+t('地区代表位置','Approximate area'):'')+'</p>'+
        '<div class="ca-places">'+slice.map(([id,i,r])=>link('work/'+id,{scene:i},title(byId.get(id))+' · '+role(r),'')).join('')+'</div>'+app.pager(listPage,Math.ceil(refs.length/16));
      aside.querySelector('#earth-back').onclick=()=>{current=null;listPage=0;areas.clearLayers();drawMarkers();list();};
      app.bindPager(aside,d=>{listPage+=d;list();aside.scrollTop=0;});
    } else {
      const slice=eligible.slice(listPage*16,listPage*16+16);
      aside.innerHTML='<h3>'+t('地点索引','Place index')+'</h3>'+(eligible.length?'<div class="ca-places">'+slice.map((g,i)=>'<button type="button" data-place="'+i+'"><span>'+esc(selectedName(g))+'</span><small>'+number(g.refs.length)+'</small></button>').join('')+'</div>'+app.pager(listPage,Math.ceil(eligible.length/16)):app.empty());
      aside.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>choose(slice[Number(b.dataset.place)],true));
      app.bindPager(aside,d=>{listPage+=d;list();aside.scrollTop=0;});
      if(work&&!eligible.length) {
        const seen=new Set();
        (detail?.scenes||[]).filter(s=>s.country&&(!campaign||s.campaign===campaign)&&(layer==='both'||(layer==='filming')===(s.role==='filming'))).forEach(s=>{
          if(seen.has(s.country)||!names.has(s.country))return;seen.add(s.country);
          const b=document.createElement('button');b.className='ca-button';b.type='button';b.textContent=t('查看地区范围','Show area')+' · '+t(names.get(s.country)[1],names.get(s.country)[2]);
          b.onclick=()=>{areas.clearLayers();countryShape(s,true);};aside.appendChild(b);
        });
      }
    }
  }
  function choose(g,zoom) {
    current=g;listPage=0;areas.clearLayers();const s=work?sceneFor.get(g.refs[0][1]):null;
    if(s?.country) countryShape(s,false);
    if(zoom)map.setView(point(g),Math.max(map.getZoom(),g.area?4:6),{animate:false});
    drawMarkers();list(g);aside.scrollTop=0;
  }
  function drawMarkers() {
    if(!active)return;
    markers.clearLayers();labels.clearLayers();
    const bounds=map.getBounds().pad(.08), bins=new Map(), cell=work?29:39;
    for (const g of eligible) {
      if(!bounds.contains(point(g)))continue;
      const pixel=map.latLngToContainerPoint(point(g)),key=(Math.floor(pixel.x/cell))+','+(Math.floor(pixel.y/cell));
      if(!bins.has(key))bins.set(key,[]);bins.get(key).push(g);
    }
    for (const bucket of bins.values()) {
      const count=bucket.reduce((sum,g)=>sum+g.refs.length,0), centre=[bucket.reduce((sum,g)=>sum+g.lat,0)/bucket.length,bucket.reduce((sum,g)=>sum+g.lng,0)/bucket.length];
      const size=Math.min(37,17+Math.log2(count+1)*3), selected=current&&bucket.includes(current);
      const icon=L.divIcon({className:'ca-marker'+(layer==='filming'?' is-film':'')+(selected?' is-active':''),html:'<span>'+number(count)+'</span>',iconSize:[size,size],iconAnchor:[size/2,size/2]});
      const label=bucket.length===1?selectedName(bucket[0]):number(bucket.length)+' '+t('处地点','places');
      const m=L.marker(centre,{icon,title:label,keyboard:true}).addTo(markers);m.getElement()?.setAttribute('aria-label',label);
      const tip=document.createElement('span');tip.textContent=label;m.bindTooltip(tip,{direction:'top',offset:[0,-size/2],permanent:Boolean(selected&&bucket.length===1)});
      m.on('click',()=>{
        if(bucket.length===1)return choose(bucket[0],false);
        const b=L.latLngBounds(bucket.map(point));
        if(map.getZoom()<11&&b.getNorthEast().distanceTo(b.getSouthWest())>1500){map.fitBounds(b,{padding:[35,35],maxZoom:Math.min(map.getZoom()+3,11),animate:false});return;}
        current=null;aside.innerHTML='<h3>'+t('选择地点','Choose a place')+'</h3><div class="ca-places"></div>';
        bucket.forEach(g=>{const button=document.createElement('button');button.type='button';button.textContent=selectedName(g)+' · '+g.refs.length;button.onclick=()=>choose(g,false);aside.lastElementChild.appendChild(button);});
      });
    }
    showRegions(bounds);
    if(map.getZoom()>=3) for(const c of base.labels||[]) {
      if((c[4]||4)>map.getZoom()||!bounds.contains(c[3]))continue;
      L.marker(c[3],{interactive:false,keyboard:false,zIndexOffset:-1000,icon:L.divIcon({className:'ca-country-label',html:esc(t(c[1],c[2])),iconSize:[90,12],iconAnchor:[45,6]})}).addTo(labels);
    }
  }
  function filter() {
    current=null;listPage=0;routes.clearLayers();areas.clearLayers();
    const matches=query?new Set(app.index.works.filter(w=>w.search.includes(query)).map(w=>w.id)):null;
    eligible=[];
    for(const g of scoped) {
      const named=!query||fold(g.zh+' '+(g.en||'')).includes(query);
      const refs=g.refs.filter(([id,i,r])=>(!work||id===work.id&&(!campaign||sceneFor.get(i)?.campaign===campaign))&&(layer==='both'||((r==='filming')===(layer==='filming')))&&(named||matches.has(id)));
      if(refs.length)eligible.push({...g,refs});
    }
    eligible.sort((a,b)=>b.refs.length-a.refs.length||selectedName(a).localeCompare(selectedName(b)));
    if(campaign && work) {
      const line=(detail.scenes||[]).filter(s=>s.campaign===campaign&&s.lat!=null&&s.role!=='filming').map(point);
      if(line.length>1)L.polyline(line,{interactive:false,color:'#f2c97a',weight:2,dashArray:'3 6'}).addTo(routes);
    }
    fit();drawMarkers();list();
    panel.querySelector('#earth-count').textContent=number(eligible.length)+' '+t('处可定位地点','mapped locations')+' · '+number(eligible.reduce((n,g)=>n+g.refs.length,0))+' '+t('条场景记录','scene records');
  }
  map.setView([28,15],2);
  labels.addTo(map);routes.addTo(map);markers.addTo(map);areas.addTo(map);
  map.on('moveend zoomend',drawMarkers);
  panel.querySelector('#earth-q').oninput=e=>{query=fold(e.target.value);filter();};
  panel.querySelector('#earth-layer').onchange=e=>{layer=e.target.value;filter();};
  panel.querySelector('.ca-mapreset').onclick=fit;
  filter();
  if(focus) {
    const g=eligible.find(p=>p.refs.some(([id,i])=>id===work.id&&i===focus.i));
    if(g)choose(g,true);else if(focus.country)countryShape(focus,true);
  }
  if(window.ResizeObserver){resize=new ResizeObserver(()=>{if(active)map.invalidateSize({pan:false});});resize.observe(map.getContainer());}
  return ()=>{active=false;resize?.disconnect();map.remove();};
};
