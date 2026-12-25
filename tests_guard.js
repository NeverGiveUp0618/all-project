// guard.js 真跑：第一次页面写进度并镜像；第二次页面 localStorage 被清空（模拟微信清缓存但 IndexedDB 还在）→ 应自动补回
const {JSDOM}=require('jsdom'),fs=require('fs');
const src=fs.readFileSync(__dirname+'/guard.js','utf8');
const BACK=new Map();                                   // 跨「页面」共享的假 IndexedDB
function mockIDB(){return{open(){const r={};setTimeout(()=>{const db={createObjectStore(){},transaction(){const tx={objectStore(){return{
  get(k){const q={};setTimeout(()=>q.onsuccess&&q.onsuccess(),0);Object.defineProperty(q,'result',{get:()=>BACK.get(k)});return q;},
  put(v,k){BACK.set(k,JSON.parse(JSON.stringify(v)));setTimeout(()=>tx.oncomplete&&tx.oncomplete(),0);}};}};return tx;}};
  r.result=db;if(!BACK.has('_init')){BACK.set('_init',1);r.onupgradeneeded&&r.onupgradeneeded();}r.onsuccess&&r.onsuccess();},0);return r;}};}
function page(pre){const d=new JSDOM('<body></body>',{url:'https://nevergiveup0618.github.io/all-project/',runScripts:'outside-only'});
  const w=d.window;w.indexedDB=mockIDB();Object.defineProperty(w.navigator,'storage',{value:{persist:()=>Promise.resolve(true)}});
  for(const k in pre)w.localStorage.setItem(k,pre[k]);w.eval(src);return w;}
let ok=0,bad=0;const t=(n,c)=>{c?ok++:bad++;console.log((c?'  ✓ ':'  ✗ ')+n)};
(async()=>{
  const a=page({bazi:'{"totalCorrect":4000}',bazi_cat_stats:'{"x":1}',yst_stat_bazi:'缓存',wst_last:'bazi'});
  await a.YG.ready;await a.YG.snapshot();
  const snap=BACK.get('latest');
  t('镜像写进了学习进度',snap&&snap.data.bazi.includes('4000')&&snap.data.bazi_cat_stats);
  t('缓存类键不进镜像',!('yst_stat_bazi' in snap.data)&&!('wst_last' in snap.data));
  const b=page({});                                      // 被清空后的新页面
  const n=await b.YG.ready;
  t('localStorage 被清空后自动补回 2 项',n===2&&b.localStorage.getItem('bazi').includes('4000'));
  const c=page({bazi:'{"totalCorrect":4001}'});          // 现有数据不能被镜像旧值覆盖
  await c.YG.ready;
  t('已有的键不被旧镜像覆盖',c.localStorage.getItem('bazi').includes('4001')&&c.localStorage.getItem('bazi_cat_stats'));
  await c.YG.snapshot();
  const d=page({});await d.YG.ready;
  t('镜像随新数据更新（只增不减）',d.localStorage.getItem('bazi').includes('4001'));

  // ⑤ GitHub 私密 Gist 自动云备份全流程测试（含安全隔离、去重、防空覆盖、免 Gist ID 恢复）
  BACK.clear();
  const GISTS=new Map();
  let reqCount=0, lastMethod='', lastBody=null;
  function mockFetch(url,opts){
    reqCount++; lastMethod=(opts&&opts.method)||'GET';
    lastBody=opts&&opts.body?JSON.parse(opts.body):null;
    const mk=(status,obj)=>Promise.resolve({ok:status>=200&&status<300,status,text:()=>Promise.resolve(JSON.stringify(obj))});
    if(url.endsWith('/gists?per_page=30')&&lastMethod==='GET'){
      return mk(200,[...GISTS.values()]);
    }
    if(url.endsWith('/gists')&&lastMethod==='POST'){
      const id='gist_test_001';
      const g={id,public:lastBody.public,files:lastBody.files,updated_at:'2026-12-25T15:00:00Z'};
      GISTS.set(id,g);
      return mk(201,g);
    }
    const m=/\/gists\/([^/?]+)$/.exec(url);
    if(m){
      const id=decodeURIComponent(m[1]), g=GISTS.get(id);
      if(!g) return mk(404,{message:'Not Found'});
      if(lastMethod==='PATCH'){ g.files=Object.assign({},g.files,lastBody.files); return mk(200,g); }
      return mk(200,g);
    }
    return mk(404,{message:'Unknown'});
  }

  const e=page({bazi:'{"totalCorrect":4200}',liuren_course_st_seen:'{"1":1}',mp_course_st_seen:'{"2":1}',zeri_seen:'{"3":1}',guanshan_srs:'{"4":1}'});
  e.fetch=mockFetch;
  await e.YG.ready;
  e.YG.saveCloudCfg({token:'ghp_secret_test_token',enabled:true,intervalMin:60});
  const r1=await e.YG.cloudBackup({force:true});
  const uploadedRaw=GISTS.get('gist_test_001')?.files['yishutang-backup-latest.json']?.content||'';
  t('首次云备份自动创建私密 Gist（public:false）',r1.ok&&r1.gistId==='gist_test_001'&&GISTS.get('gist_test_001').public===false);
  t('Token 绝不泄漏进云端备份内容',!uploadedRaw.includes('ghp_secret_test_token')&&!uploadedRaw.includes('yg_gist_cfg'));
  t('云备份成功后自动更新 yg_export 时间戳',e.YG.lastExport()>0);

  const cBefore=reqCount;
  const r2=await e.YG.cloudMaybe();
  t('未到间隔时间不发网络请求',r2.skipped&&reqCount===cBefore);

  // 模拟超过间隔但数据未变：应跳过重复 PATCH
  e.YG.saveCloudCfg({lastSync:Date.now()-120*60000});
  const cBefore2=reqCount;
  const r3=await e.YG.cloudMaybe();
  t('超过间隔但数据无变化跳过重复上传',r3.ok&&r3.skipped&&reqCount===cBefore2);

  // 模拟数据变化且超过间隔：应触发 PATCH 更新
  e.localStorage.setItem('bazi','{"totalCorrect":4250}');
  e.YG.saveCloudCfg({lastSync:Date.now()-120*60000});
  const r4=await e.YG.cloudMaybe();
  t('数据变化且到间隔自动 PATCH 更新云端',r4.ok&&!r4.skipped&&lastMethod==='PATCH'&&GISTS.get('gist_test_001').files['yishutang-backup-latest.json'].content.includes('4250'));

  // 防空数据/骤减覆盖云端保护
  e.localStorage.removeItem('liuren_course_st_seen');
  e.localStorage.removeItem('mp_course_st_seen');
  e.localStorage.removeItem('zeri_seen');
  e.localStorage.removeItem('guanshan_srs');
  e.YG.saveCloudCfg({lastSync:Date.now()-120*60000});
  const rDrop=await e.YG.cloudMaybe();
  t('本机数据项骤减时暂停自动覆盖云端',rDrop.skipped&&/骤减/.test(rDrop.reason||''));

  // 模拟全新设备/微信清缓存后，只粘 Token（不填 Gist ID）一键找回
  const f=page({});
  f.fetch=mockFetch;
  await f.YG.ready;
  const rPull=await f.YG.cloudRestore({token:'ghp_secret_test_token'});
  t('新设备仅凭 Token 自动找到 Gist 并无损拉回全部进度',rPull.ok&&rPull.gistId==='gist_test_001'&&rPull.count===5&&rPull.obj.data.bazi.totalCorrect===4250);

  console.log(`\n${bad?'✗':'✓'} 通过 ${ok} 项，失败 ${bad} 项`);process.exit(bad?1:0);
})();
