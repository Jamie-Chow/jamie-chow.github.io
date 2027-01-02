(function () {
  'use strict';
  const root=document.getElementById('cyber-atlas');
  if (!root) return;
  const assets=new URL('.',document.currentScript.src);
  const home=root.querySelector('#overview'), panel=root.querySelector('#ca-panel'), nav=root.querySelector('#ca-nav');
  const loads=new Map();
  const esc=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const t=(zh,en)=>document.documentElement.dataset.lang==='zh' ? (zh||en||'') : (en||zh||'');
  const title=w=>t(w.zh,w.en);
  const kind=k=>({film:t('已看影视','Watched'),movie:t('电影','Films'),tv:t('剧集','Series'),game:t('玩过的游戏','Games played')})[k]||'';
  function workKind(w) {
    if (w.type==='film' && w.sub==='电影') return kind('movie');
    if (w.type==='film' && w.sub==='剧集') return kind('tv');
    return kind(w.type);
  }
  function matchesKind(w,type) {
    if (type==='movie' || type==='tv') return w.type==='film' && w.sub===(type==='movie'?'电影':'剧集');
    return type==='all' || w.type===type;
  }
  const role=k=>({story:t('故事地','Story setting'),book:t('书中地点','Place in the book'),mission:t('关卡地点','Mission setting'),live:t('节目现场','Program setting'),
    filming:t('取景地','Filming location'),fiction:t('虚构地点','Fictional setting'),space:t('星际场景','Space scene')})[k]||'';
  const number=n=>Number(n||0).toLocaleString('en-US');
  const fold=s=>String(s||'').normalize('NFKC').toLocaleLowerCase().trim();
  const heading=(name,description='')=>'<div class="ca-heading"><div><h2>'+esc(name)+'</h2>'+(description?'<p>'+esc(description)+'</p>':'')+'</div></div>';
  const opt=(v,label,selected)=>'<option value="'+esc(v)+'"'+(String(selected)===String(v)?' selected':'')+'>'+esc(label)+'</option>';
  const field=(name,control,grow=false)=>'<label class="ca-field'+(grow?' grow':'')+'"><span>'+esc(name)+'</span>'+control+'</label>';
  const safeLink=(url,label)=>'<a class="ca-source" href="'+esc(url)+'" target="_blank" rel="noopener noreferrer">'+esc(label)+' ↗</a>';
  const href=(view,params={})=>{const q=new URLSearchParams();for(const [k,v] of Object.entries(params)) if(v!=null && v!=='') q.set(k,v);return '#'+view+(q.size?'?'+q:'');};
  const link=(view,params,label,cls='ca-button')=>'<a class="'+cls+'" target="_self" href="'+esc(href(view,params))+'">'+esc(label)+'</a>';
  function load(file) {
    if (!loads.has(file)) loads.set(file,new Promise((resolve,reject)=>{
      const el=document.createElement('script'); el.src=new URL(file,assets).href;
      el.onload=resolve; el.onerror=()=>{loads.delete(file);el.remove();reject(new Error(file));};document.head.appendChild(el);
    }));
    return loads.get(file);
  }
  let index, byId, rank, revision=0, dispose, section='';
  const data=()=>window.FootprintData;
  async function indexReady() {
    await load('data/index.js');
    if (index) return;
    index=data().index;
    byId=new Map(index.works.map(w=>[w.id,w]));rank=new Map(index.featured.map((id,i)=>[id,i]));
    index.works.forEach(w=>{w.search=fold([w.zh,w.en,w.by,w.genre,w.region,w.series].filter(Boolean).join(' '));});
  }
  async function details(work) {
    const name=work.part.toString(16);await load('data/works-'+name+'.js');return data()['part'+name][work.id];
  }
  function poster(work) {
    if (!work.cover) return '<span aria-hidden="true" class="ca-poster ca-poster-empty"><span>'+esc(title(work))+'</span></span>';
    const [sheet,regularSlot]=work.cover, featureSlot=index.featuredArt?.indexOf(work.id)??-1;
    const usesFeatured=featureSlot>=0,slot=usesFeatured?featureSlot:regularSlot,cols=usesFeatured?6:index.columns,rows=usesFeatured?Math.ceil(index.featuredArt.length/6):index.rows[sheet];
    const url=new URL(usesFeatured?'data/featured.webp':'data/covers-'+sheet.toString(16).padStart(2,'0')+'.webp',assets);
    return '<span class="ca-poster" aria-hidden="true"><img alt="" loading="lazy" src="'+esc(url.href)+'" style="width:'+cols*100+'%;height:'+rows*100+'%;left:'+(-(slot%cols)*100)+'%;top:'+(-Math.floor(slot/cols)*100)+'%"></span>';
  }
  function card(work) {
    return '<a class="ca-work" href="#work/'+work.id+'" target="_self">'+poster(work)+'<small>'+esc([workKind(work),work.year].filter(Boolean).join(' · '))+'</small><strong>'+esc(title(work))+'</strong></a>';
  }
  function pager(page,pages) {
    return pages<2?'':'<div class="ca-pager"><button class="ca-button" type="button" data-step="-1" '+(page<=0?'disabled':'')+'>'+t('上一页','Previous')+'</button><span>'+number(page+1)+' / '+number(pages)+'</span><button class="ca-button" type="button" data-step="1" '+(page>=pages-1?'disabled':'')+'>'+t('下一页','Next')+'</button></div>';
  }
  function bindPager(node,move) {node.querySelectorAll('[data-step]').forEach(b=>b.onclick=()=>move(Number(b.dataset.step)));}
  function empty() {return '<p class="ca-count" role="status">'+t('没有符合条件的记录。','No matching records.')+'</p>';}
  const catalogKinds=['all','film','movie','tv','game'];
  const catalogState={q:'',type:'all',scope:'all',series:'',sort:'featured',page:0};
  function catalog(params) {
    const st=catalogState;
    const requested=params.get('type'), type=catalogKinds.includes(requested)?requested:'all';
    if(st.type!==type) Object.assign(st,{type,q:'',series:'',scope:'all',page:0});
    const series=type==='game'?[...new Set(index.works.filter(w=>w.type==='game' && w.series).map(w=>w.series))].sort():[];
    const name=type==='game'?t('我玩过的游戏','Games I’ve played'):type==='all'?t('我的片单与游戏','My watch and play history'):t('我看过的影视','Films and series I’ve watched');
    panel.innerHTML=heading(name,t('按片名、导演或游戏系列查找。剧集和游戏沿用我记录的季和版本。','Search by title, director or game series. Series and games are listed by the seasons and editions in my collection.'))+
      '<div class="ca-toolbar">'+field(t('检索作品','Search works'),'<input type="search" id="ca-query" autocomplete="off" value="'+esc(st.q)+'" placeholder="'+t('作品名、作者、导演…','Title, author, director…')+'">',true)+
      field(t('场景','Scene coverage'),'<select id="ca-scope">'+[['all',t('全部作品','All works')],['scenes',t('有场景出处','With sourced scenes')],['earth',t('地球地点','Earth settings')],['space',t('星际场景','Space scenes')],['shot',t('有取景地','With filming sites')]].map(([k,n])=>opt(k,n,st.scope)).join('')+'</select>')+
      (series.length?field(t('游戏系列','Game series'),'<select id="ca-series">'+opt('',t('全部系列','All series'),st.series)+series.map(s=>opt(s,s,st.series)).join('')+'</select>'):'')+
      field(t('排序','Sort'),'<select id="ca-sort">'+[['featured',t('首页选列','Featured first')],['recent',t('发行年由近到远','Newest release')],['title',t('标题','Title')]].map(([k,n])=>opt(k,n,st.sort)).join('')+'</select>')+'</div>'+
      '<div class="ca-pills">'+catalogKinds.map(k=>'<button class="ca-pill" data-kind="'+k+'" type="button" aria-pressed="'+(st.type===k)+'">'+(k==='all'?t('全部足迹','All entries'):kind(k))+' '+number(k==='all'?index.totals.works:index.totals[k])+'</button>').join('')+'</div><div id="ca-results"></div>';
    const results=panel.querySelector('#ca-results');
    function draw() {
      const q=fold(st.q);
      const rows=index.works.filter(w=>matchesKind(w,st.type)&&(!st.series||st.series===w.series)&&(st.scope==='all'||w[st.scope]>0)&&(!q||w.search.includes(q)));
      if (st.sort==='title') rows.sort((a,b)=>title(a).localeCompare(title(b),t('zh','en')));
      else rows.sort((a,b)=>(st.sort==='featured'?(rank.get(a.id)??999)-(rank.get(b.id)??999):0)||(+b.year||0)-(+a.year||0)||a.id.localeCompare(b.id));
      const size=18, pages=Math.ceil(rows.length/size);st.page=Math.max(0,Math.min(st.page,pages-1));
      results.innerHTML='<p class="ca-count" role="status">'+number(rows.length)+' '+(type==='game'?t('个游戏版本','game editions'):t('条记录','entries'))+'</p>'+(rows.length?'<div class="ca-grid">'+rows.slice(st.page*size,(st.page+1)*size).map(card).join('')+'</div>'+pager(st.page,pages):empty());
      bindPager(results,delta=>{st.page+=delta;draw();results.scrollIntoView({block:'start'});});
    }
    panel.querySelector('#ca-query').oninput=e=>{st.q=e.target.value;st.page=0;draw();};
    panel.querySelector('#ca-scope').onchange=e=>{st.scope=e.target.value;st.page=0;draw();};
    panel.querySelector('#ca-sort').onchange=e=>{st.sort=e.target.value;st.page=0;draw();};
    if(series.length) panel.querySelector('#ca-series').onchange=e=>{st.series=e.target.value;st.page=0;draw();};
    panel.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>{location.hash=href('catalog',{type:b.dataset.kind});});
    draw();
  }
  function sceneRow(work,s,selected=false) {
    const position=s.lat!=null || Boolean(s.country);
    return '<li class="'+(selected?'is-selected':'')+'" data-scene="'+s.i+'"><small>'+esc([role(s.role),s.precision,s.num?t('第 '+s.num+' 关','Mission '+s.num):''].filter(Boolean).join(' · '))+'</small>'+
      '<h3>'+esc(t(s.zh,s.en))+'</h3>'+(s.mission?'<small>'+esc(t(s.campaign,s.campaignEn)+' · '+t(s.mission,s.missionEn))+'</small>':'')+
      '<p>'+esc(t(s.note,s.noteEn))+'</p>'+safeLink(s.url,t(s.credit||'场景出处','Scene source'))+
      (position?' &nbsp; '+link('map',{work:work.id,scene:s.i,layer:s.role==='filming'?'filming':'story'},t('地图定位','Locate on map'),'ca-source'):'')+'</li>';
  }
  async function showWork(id,params,rev) {
    const w=byId.get(id);if(!w) {missingWork();return;}
    const d=await details(w);if(revision!==rev)return;
    const types=[...new Set(d.scenes.map(s=>s.role))];let selected=params.has('scene')?Number(params.get('scene')):null, page=0, filter='all', query='';
    if(selected!==null)page=Math.max(0,Math.floor(d.scenes.findIndex(s=>s.i===selected)/10));
    panel.innerHTML=link('catalog',{type:catalogState.type==='all'?w.type:catalogState.type},t('← 我的片单与游戏','← My collection'),'ca-back')+
      '<div class="ca-detail-head">'+poster(w)+'<div><small>'+esc([workKind(w),w.year,w.region].filter(Boolean).join(' · '))+'</small><h2>'+esc(title(w))+'</h2>'+
      (w.by?'<p>'+esc(w.by)+'</p>':'')+'<small>'+esc([w.genre,d.publisher,d.platform].filter(Boolean).join(' · '))+'</small>'+
      (d.zh||d.en?'<p>'+esc(t(d.zh,d.en))+'</p>':'')+(d.url?safeLink(d.url,t('作品资料','Work record')):'')+
      '<div class="ca-actions">'+(d.scenes.some(s=>s.lat!=null||s.country)?link('map',{work:id,layer:w.earth?'story':w.shot?'filming':'story'},t('作品地图','Work map')):'')+
      (w.campaigns?link('campaigns',{work:id},t('浏览战役','Browse campaigns')):'')+(w.space?link('space',{work:id},t('进入星际图','Open star chart')):'')+'</div></div></div>'+
      (types.length?'<div class="ca-toolbar">'+field(t('搜索场景','Find a scene'),'<input id="scene-q" type="search">',true)+field(t('地点类型','Location type'),'<select id="scene-role">'+opt('all',t('全部场景','All scenes'),'all')+types.map(k=>opt(k,role(k),'')).join('')+'</select>')+'</div><div id="scene-list"></div>':'<p class="ca-count">'+t('这条足迹暂未附上场景资料。','This entry has no mapped scene references yet.')+'</p>');
    if(!types.length)return;
    const out=panel.querySelector('#scene-list');
    function draw() {
      const arr=d.scenes.filter(s=>(filter==='all'||s.role===filter)&&(!query||fold([s.zh,s.en,s.mission,s.campaign,s.note,s.noteEn].join(' ')).includes(query)));
      const size=10,pages=Math.ceil(arr.length/size);page=Math.max(0,Math.min(page,pages-1));
      out.innerHTML='<p class="ca-count">'+number(arr.length)+' '+t('条有出处的场景','sourced scenes')+'</p><ul class="ca-rows">'+arr.slice(page*size,(page+1)*size).map(s=>sceneRow(w,s,s.i===selected)).join('')+'</ul>'+(!arr.length?empty():'')+pager(page,pages);
      bindPager(out,d=>{page+=d;draw();out.scrollIntoView({block:'start'});});
    }
    panel.querySelector('#scene-q').oninput=e=>{query=fold(e.target.value);page=0;draw();};
    panel.querySelector('#scene-role').onchange=e=>{filter=e.target.value;page=0;draw();};draw();
  }
  function getRoute() {
    const [route='overview',q='']=location.hash.slice(1).split('?');
    for (const guide of home.querySelectorAll('[data-guide]')) {
      const key=guide.dataset.guide;
      if(route===key||route.startsWith(key+'-')) {
        const p=new URLSearchParams({work:guide.dataset.work});
        if(guide.dataset.campaign)p.set('campaign',guide.dataset.campaign);
        const stop=Array.from(guide.querySelectorAll('[data-stop]')).find(li=>li.dataset.stop===route.slice(key.length+1));
        if(stop)p.set('scene',stop.dataset.scene);
        return {view:'map',params:p};
      }
    }
    const [v,id]=route.split('/');
    return {view:v==='shelf'?'catalog':['catalog','map','space','campaigns','time','work'].includes(v)?v:'overview',id,params:new URLSearchParams(q)};
  }
  function missingWork() {
    panel.innerHTML=heading(t('这条记录不在我的足迹中','This entry is outside my collection'))+link('catalog',{},t('浏览我的片单与游戏','Browse my collection'));
  }
  const api={t,esc,title,kind,matchesKind,role,number,fold,heading,field,opt,link,href,empty,pager,bindPager,load,card,details,sceneRow,
    get index(){return index;},get byId(){return byId;}, data,assets,panel};
  async function render(scroll=false) {
    const {view,id,params}=getRoute(), rev=++revision;
    if(dispose) {dispose();dispose=null;}
    section=view;home.hidden=view!=='overview';panel.hidden=view==='overview';
    nav.querySelectorAll('a').forEach(a=>{if(a.dataset.view===(view==='work'?'catalog':view))a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    if(scroll && (nav.getBoundingClientRect().top<40||nav.getBoundingClientRect().top>innerHeight*.6)) nav.scrollIntoView({block:'start'});
    if(panel.hidden)return;
    panel.innerHTML='<p class="ca-count" role="status">'+t('正在读取图集…','Loading atlas…')+'</p>';
    try {
      await indexReady();if(rev!==revision)return;
      if(params.has('work') && !byId.has(params.get('work'))) { missingWork(); return; }
      if(view==='catalog')return catalog(params);
      if(view==='work')return await showWork(id,params,rev);
      if(view==='map') {
        await Promise.all([load('leaflet.js'),load('land.js'),load('data/places.js'),load('earth.js')]);
        if(rev===revision) {
          const cleanup=await window.FootprintEarth(api,params,()=>rev===revision);
          if(rev===revision)dispose=cleanup;else cleanup?.();
        }
      } else {
        await Promise.all([load('lenses.js'),load('data/lenses.js')]);if(rev!==revision)return;
        await window.FootprintLenses[view](api,params,()=>rev===revision);
      }
    } catch(error) {
      if(rev!==revision)return;
      console.error('Atlas view:',view,error);
      panel.innerHTML=heading(t('这一部分暂时未能载入','This part of the atlas could not load'))+'<button type="button" class="ca-button">'+t('重新载入','Retry')+'</button>';
      panel.querySelector('button').onclick=()=>render();
    }
  }
  window.addEventListener('hashchange',()=>render(true));
  new MutationObserver(()=>render(false)).observe(document.documentElement,{attributes:true,attributeFilter:['data-lang']});
  render();
})();
