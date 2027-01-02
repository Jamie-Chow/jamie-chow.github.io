(function () {
  'use strict';
  const systemNames={'太阳系':'Solar System','半人马座α星系':'Alpha Centauri','沙丘宇宙':'Dune universe','星球大战银河系':'Star Wars galaxy',
    '异形宇宙':'Alien universe','虫洞彼端':'Beyond the wormhole','漫威宇宙':'Marvel universe','索拉里斯星系':'Solaris system',
    '瑞克和莫蒂宇宙':'Rick and Morty universe','变形金刚宇宙':'Transformers universe','未标明星域':'System unspecified'};
  const bodyNames={'地球':'Earth','月球':'Moon','火星':'Mars','木星':'Jupiter','土星':'Saturn','海王星':'Neptune','太阳':'Sun',
    '木卫二':'Europa','潘多拉':'Pandora','厄拉克斯':'Arrakis','卡拉丹':'Caladan','吉迪主星':'Giedi Prime'};
  function space(app,params) {
    const {t,esc,title,number,heading,field,opt,byId,panel,link}=app, stars=app.data().lenses.stars;
    let work=params.get('work')||'', system='', body='', page=0;
    const workIds=[...new Set(stars.map(r=>r.work))].sort((a,b)=>title(byId.get(a)).localeCompare(title(byId.get(b))));
    if(!workIds.includes(work))work='';
    const sysName=s=>t(s,systemNames[s]||s);
    panel.innerHTML=heading(t('星际图','Star chart'),t('按作品、星域和天体查看场景。图上位置用于组织叙事，轨道和距离采用示意比例。','Explore scenes by work, fictional universe and celestial body. Positions and orbital distances are schematic.'))+
      '<div class="ca-toolbar">'+field(t('作品航程','Work'),'<select id="space-work">'+opt('',t('全部作品','All works'),work)+workIds.map(id=>opt(id,title(byId.get(id)),work)).join('')+'</select>',true)+
      field(t('星域','System'),'<select id="space-system"></select>')+field(t('天体或场景','Body or setting'),'<select id="space-body"></select>')+'</div>'+
      '<div class="ca-split"><div><div class="ca-orbit" role="group" aria-label="'+t('星域节点','Star system nodes')+'"></div><p id="space-count" class="ca-count"></p></div><aside class="ca-aside" id="space-list"></aside></div>';
    const workSelect=panel.querySelector('#space-work'),sysSelect=panel.querySelector('#space-system'),bodySelect=panel.querySelector('#space-body');
    function draw() {
      const all=stars.filter(r=>!work||r.work===work);
      const systems=[...new Set(all.map(r=>r.system||'未标明星域'))];
      if(!systems.includes(system))system=systems.includes('太阳系')?'太阳系':systems[0];
      sysSelect.innerHTML=systems.map(s=>opt(s,sysName(s),system)).join('');
      const set=all.filter(r=>(r.system||'未标明星域')===system);
      const bodies=new Map();
      set.forEach(r=>{const key=r.body||r.zh;if(!bodies.has(key))bodies.set(key,[]);bodies.get(key).push(r);});
      const keys=[...bodies.keys()].sort((a,b)=>bodies.get(b).length-bodies.get(a).length||a.localeCompare(b));
      if(!bodies.has(body))body=keys[0];
      const bodyLabel=k=>{const row=bodies.get(k)[0];return t(k,row.bodyEn||bodyNames[k]||(row.body?'':row.en)||k);};
      bodySelect.innerHTML=keys.map(k=>opt(k,bodyLabel(k),body)).join('');
      const chosen=Math.floor(Math.max(0,keys.indexOf(body))/8), visible=keys.slice(chosen*8,chosen*8+8);
      const plot=panel.querySelector('.ca-orbit');
      plot.innerHTML='<div class="orbit-ring" style="width:32%;height:33%"></div><div class="orbit-ring" style="width:65%;height:58%"></div><div class="orbit-ring" style="width:92%;height:80%"></div>';
      visible.forEach((key,i)=>{
        const angle=i*2*Math.PI/visible.length-.68, x=50+(visible.length===1?0:36*Math.cos(angle)), y=49+(visible.length===1?0:33*Math.sin(angle));
        const b=document.createElement('button');b.type='button';b.className='star-node';b.style.left=x+'%';b.style.top=y+'%';
        b.setAttribute('aria-pressed',String(key===body));b.innerHTML='<i></i>'+esc(bodyLabel(key));b.onclick=()=>{body=key;page=0;draw();};plot.appendChild(b);
      });
      panel.querySelector('#space-count').textContent=sysName(system)+' · '+number(keys.length)+' '+t('个天体或场景组','bodies or settings')+' · '+number(set.length)+' '+t('条场景','scenes');
      const out=panel.querySelector('#space-list'), rows=bodies.get(body)||[], pages=Math.ceil(rows.length/9);
      out.innerHTML='<h3>'+esc(body?bodyLabel(body):'')+'</h3><ul class="ca-rows">'+rows.slice(page*9,page*9+9).map(r=>'<li><small>'+esc(title(byId.get(r.work)))+'</small><h3>'+link('work/'+r.work,{scene:r.i},t(r.zh,r.en),'')+'</h3>'+
        (r.nature?'<small>'+esc(t(r.nature,r.nature==='真实天体'?'Real celestial body':'Fictional setting'))+'</small>':'')+'</li>').join('')+'</ul>'+app.pager(page,pages);
      app.bindPager(out,d=>{page+=d;draw();out.scrollTop=0;});
    }
    workSelect.onchange=()=>{work=workSelect.value;system='';body='';page=0;draw();};
    sysSelect.onchange=()=>{system=sysSelect.value;body='';page=0;draw();};
    bodySelect.onchange=()=>{body=bodySelect.value;page=0;draw();};draw();
  }
  async function campaigns(app,params,alive) {
    const {t,esc,title,number,heading,field,opt,byId,panel,link,fold}=app, all=app.data().lenses.campaigns;
    const ids=[...new Set(all.map(c=>c.work))], names=new Map(ids.map(id=>[id,title(byId.get(id))]));
    ids.sort((a,b)=>names.get(a).localeCompare(names.get(b)));
    let id=params.get('work'), selected=params.get('campaign')||'', q='', page=0,seq=0;
    if(!ids.includes(id))id=ids.includes('game-age-of-empires-2')?'game-age-of-empires-2':ids[0];
    panel.innerHTML=heading(t('玩过的游戏 · 战役与关卡','Campaigns in games I’ve played'),t('这些游戏收录了 ','These game editions contain ')+number(all.length)+t(' 组战役、',' campaigns and ')+number(app.index.totals.missions)+t(' 道关卡。选择一个版本，回看它的战役、地点和出处。',' documented missions. Choose an edition to explore its settings and sources.'))+
      '<div class="ca-toolbar">'+field(t('游戏版本','Game edition'),'<select id="camp-work">'+ids.map(g=>opt(g,names.get(g),id)).join('')+'</select>',true)+
      field(t('战役','Campaign'),'<select id="camp-select"></select>',true)+field(t('查找关卡或地点','Find a mission or place'),'<input id="camp-q" type="search">')+'</div><div id="camp-out"></div>';
    const gameSelect=panel.querySelector('#camp-work'),which=panel.querySelector('#camp-select'),out=panel.querySelector('#camp-out');
    if(!ids.length){out.innerHTML=app.empty();return;}
    async function draw() {
      const n=++seq,w=byId.get(id), options=all.filter(c=>c.work===id);
      if(!options.some(c=>c.name===selected)) selected=options.find(c=>c.name==='圣女贞德')?.name||options[0].name;
      which.innerHTML=options.map(c=>opt(c.name,t(c.name,c.en)+' ('+c.missions+')',selected)).join('');
      const d=await app.details(w);if(!alive()||seq!==n)return;
      const scenes=d.scenes.filter(s=>s.campaign===selected),missions=new Map();
      for(const s of scenes){const key=String(s.num??s.mission);if(!missions.has(key))missions.set(key,[]);missions.get(key).push(s);}
      const subset=[...missions.values()].filter(rows=>!q||rows.some(s=>fold([s.zh,s.en,s.mission,s.missionEn,s.note,s.noteEn].join(' ')).includes(q)));
      const size=12,pages=Math.ceil(subset.length/size);page=Math.min(Math.max(0,page),Math.max(0,pages-1));
      out.innerHTML='<div class="ca-line"><div><h3>'+esc(t(selected,options.find(c=>c.name===selected)?.en))+'</h3><p class="ca-count">'+number(subset.length)+' '+t('道关卡','missions')+' · '+number(scenes.length)+' '+t('条场景记录','scene records')+'</p></div>'+
        (scenes.some(s=>s.lat!=null||s.country)?link('map',{work:id,campaign:selected},t('战役地图 ↗','Campaign map ↗')):'')+'</div><ol class="ca-rows">'+
        subset.slice(page*size,(page+1)*size).map(rows=>{const s=rows[0];return '<li><small>'+esc([s.num?t('第 '+s.num+' 关','Mission '+s.num):'',s.year].filter(Boolean).join(' · '))+'</small><h3>'+esc(t(s.mission,s.missionEn))+'</h3><p>'+esc(t(s.note,s.noteEn))+'</p><div class="ca-actions">'+rows.map(r=>link('work/'+id,{scene:r.i},t(r.zh,r.en)+' ↗','ca-source')).join('')+'</div></li>';}).join('')+'</ol>'+(!subset.length?app.empty():'')+app.pager(page,pages);
      app.bindPager(out,delta=>{page+=delta;draw();out.scrollIntoView({block:'start'});});
    }
    gameSelect.onchange=()=>{id=gameSelect.value;selected='';page=0;draw();};
    which.onchange=()=>{selected=which.value;page=0;draw();};
    panel.querySelector('#camp-q').oninput=e=>{q=fold(e.target.value);page=0;draw();};
    await draw();
  }
  function time(app) {
    const {t,esc,number,title,heading,field,opt,kind,panel,link,fold,index}=app;
    const periods=index.periods, english=['Before 1400 CE','1400–1799','1800–1899','1900–1949','1950–1999','2000–2029','2030 onward','Fictional calendar','Undated'];
    const label=i=>t(i===0?'公元 1400 年以前':periods[i].label,english[i]);
    let type='all',q='',axis='story',bucket=null,page=0;
    function belongs(w,mode,p) {
      const release=/^\d{4}$/.test(w.year||'')?Number(w.year):null;
      const spans=mode==='story'?(w.spans||[]):release===null?[]:[[release,release]];
      if(p.fictional)return mode==='story'&&w.fictional;
      if(p.undated)return !spans.length&&!(mode==='story'&&w.fictional);
      return spans.some(([a,b])=>a<=(p.end??Infinity)&&b>=(p.start??-Infinity));
    }
    panel.innerHTML=heading(t('双时间轴','Two timelines'),t('把我的片单和游戏放到时间线上。左栏是故事或战役发生的年代，右栏是上映、首播或发行年份。点数字查看对应的作品。','Place my collection in time. The left column shows when each story or mission takes place and the right shows its release or premiere year. Select a count to see the titles.'))+
      '<div class="ca-toolbar">'+field(t('作品类型','Work type'),'<select id="time-type">'+['all','film','movie','tv','game'].map(k=>opt(k,k==='all'?t('全部','All'):kind(k),type)).join('')+'</select>')+field(t('检索作品','Search works'),'<input id="time-q" type="search">',true)+'</div><div id="time-chart"></div><div id="time-out"></div>';
    const chart=panel.querySelector('#time-chart'),out=panel.querySelector('#time-out');
    function draw() {
      const subset=index.works.filter(w=>app.matchesKind(w,type)&&(!q||w.search.includes(q)));
      const counts=periods.map(p=>['story','release'].map(m=>subset.reduce((n,w)=>n+(belongs(w,m,p)?1:0),0)));
      const max=[0,1].map(j=>Math.max(1,...counts.map(c=>c[j])));
      chart.innerHTML='<div class="ca-axis"><b>'+t('时期','Period')+'</b><b>'+t('故事年代','Story period')+'</b><b>'+t('发行年份','Release year')+'</b></div>'+
        periods.map((p,i)=>'<div class="ca-axis"><span>'+esc(label(i))+'</span>'+['story','release'].map((m,j)=>'<button type="button" data-period="'+i+'" data-mode="'+m+'" aria-pressed="'+(bucket===i&&axis===m)+'" '+(!counts[i][j]?'disabled':'')+' aria-label="'+esc(label(i)+' · '+(j?t('发行年份','Release'):t('故事年代','Story'))+' · '+counts[i][j])+'"><i style="width:'+(counts[i][j]/max[j]*100)+'%"></i>'+number(counts[i][j])+'</button>').join('')+'</div>').join('');
      chart.querySelectorAll('[data-period]').forEach(b=>b.onclick=()=>{const v=Number(b.dataset.period);bucket=bucket===v&&axis===b.dataset.mode?null:v;axis=b.dataset.mode;page=0;draw();});
      const rows=(bucket==null?subset.filter(w=>w.spans?.length||w.fictional):subset.filter(w=>belongs(w,axis,periods[bucket]))).slice();
      const sortValue=w=>axis==='story'?(w.spans?.[0]?.[0]??99999):Number(w.year)||99999;
      rows.sort((a,b)=>sortValue(a)-sortValue(b)||title(a).localeCompare(title(b)));
      const pages=Math.ceil(rows.length/12);page=Math.max(0,Math.min(page,pages-1));
      out.innerHTML='<h3>'+esc(bucket==null?t('已标注故事年代的作品','Works with a story period'):label(bucket)+' · '+(axis==='story'?t('故事年代','Story period'):t('发行年份','Release year')))+'</h3><p class="ca-count">'+number(rows.length)+' '+t('部作品','works')+'</p><ul class="ca-rows">'+rows.slice(page*12,page*12+12).map(w=>{
        const dates=w.spans?.map(([a,b])=>a===b?String(a):a+'–'+b).join(', ')||(w.fictional?t('架空纪年','Fictional calendar'):'—');
        return '<li>'+link('work/'+w.id,{},title(w),'')+' <small>'+esc(t('故事','Story')+' '+dates+' · '+t('发行','Release')+' '+(w.year||'—'))+'</small></li>';}).join('')+'</ul>'+app.pager(page,pages);
      app.bindPager(out,d=>{page+=d;draw();out.scrollIntoView({block:'start'});});
    }
    panel.querySelector('#time-type').onchange=e=>{type=e.target.value;page=0;draw();};
    panel.querySelector('#time-q').oninput=e=>{q=fold(e.target.value);page=0;draw();};draw();
  }
  window.FootprintLenses={space,campaigns,time};
})();
