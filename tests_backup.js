const {JSDOM}=require('jsdom');const fs=require('fs');const path=require('path');
const html=fs.readFileSync(process.argv[2]||path.join(__dirname,'backup.html'),'utf8');
const guardSrc=fs.readFileSync(path.join(__dirname,'guard.js'),'utf8');
let pass=0,fail=0;
const ok=(c,m)=>{c?(pass++,console.log('  ✓ '+m)):(fail++,console.log('  ✗ '+m));};

const seen={},read={},q={},lr={},gs={},srs={};
for(let i=1;i<=375;i++)seen[i]=1756000000000+i*1000;
for(let i=1;i<=16;i++){read['c'+i]=100;read['n'+i]=100;}
for(let i=1;i<=126;i++)q[i]=1;
for(let i=1;i<=25;i++)lr['L'+String(i).padStart(2,'0')]=100;
for(let i=1;i<=200;i++)gs['A#'+i]=1;
for(let i=1;i<=421;i++)srs['k'+i]={reviews:3,next:1756000000000};
const store={
  mianyang_scope_v1:'area:north',
  mianyang_map_v1:JSON.stringify({known:{'city:zitong':1},placeKnown:{sch_swust:1},quizDone:4,quizRight:3}),
  bazi_cat_stats:JSON.stringify({财:{a:200,e:40},官:{a:150,e:22}}),
  bazi_course_seen:JSON.stringify(seen),bazi_course_read:JSON.stringify(read),
  liuren_course_read:JSON.stringify(lr),liuren_course_qseen:JSON.stringify(q),
  guanshan_read:JSON.stringify(gs),guanshan_srs:JSON.stringify(srs),
  yst_stat_bazi:'不应进备份的看板缓存'
};

const GISTS=new Map();
function mockFetch(url,opts){
  const method=(opts&&opts.method)||'GET';
  const body=opts&&opts.body?JSON.parse(opts.body):null;
  const mk=(status,obj)=>Promise.resolve({ok:status>=200&&status<300,status,text:()=>Promise.resolve(JSON.stringify(obj))});
  if(url.endsWith('/gists?per_page=30')&&method==='GET') return mk(200,[...GISTS.values()]);
  if(url.endsWith('/gists')&&method==='POST'){
    const id='gist_heavy_001', g={id,public:body.public,files:body.files,updated_at:'2026-12-25T15:30:00Z'};
    GISTS.set(id,g); return mk(201,g);
  }
  const m=/\/gists\/([^/?]+)$/.exec(url);
  if(m){
    const g=GISTS.get(decodeURIComponent(m[1]));
    if(!g) return mk(404,{message:'Not Found'});
    if(method==='PATCH'){g.files=Object.assign({},g.files,body.files);return mk(200,g);}
    return mk(200,g);
  }
  return mk(404,{message:'Unknown'});
}

function openPage(pre){
  const safeGuard=guardSrc.replace(/<\/script>/gi,'<\\/script>');
  const inlined=html.replace('<script src="guard.js"></script>','<script>'+safeGuard+'</script>');
  return new JSDOM(inlined,{runScripts:'dangerously',url:'https://nevergiveup0618.github.io/all-project/backup.html',
    beforeParse(w){w.fetch=mockFetch;for(const k in pre)w.localStorage.setItem(k,pre[k]);}});
}

(async()=>{
  const A=openPage(store), dA=A.window.document;
  ok(!dA.getElementById('wxBanner')&&!dA.getElementById('gen')&&!dA.getElementById('in'),'页面精简，已去掉旧手动导出/导入与微信隔离横幅');
  ok(dA.getElementById('cloudPanel')&&dA.getElementById('cSaveRun')&&dA.getElementById('cPull'),'云端自动备份主界面与恢复按钮齐全');
  dA.getElementById('cToken').value='ghp_heavy_secret';
  dA.getElementById('cInterval').value='1440';
  dA.getElementById('cSaveRun').click();
  await new Promise(r=>setTimeout(r,80));
  const raw=GISTS.get('gist_heavy_001')?.files['yishutang-backup-latest.json']?.content||'';
  ok(/云端备份成功/.test(dA.getElementById('mCloud').textContent),'重度数据一键保存到私密 Gist 成功');
  ok(!raw.includes('ghp_heavy_secret')&&!raw.includes('yst_stat_bazi'),'上传数据排除 Token 与看板缓存');

  // 乙机：全新设备，只填 Token 点「从云端恢复」→ 页面内出现确认框（不依赖微信可能拦截的 window.confirm）→ 点「确认恢复到本机」
  const B=openPage({}), wB=B.window, dB=wB.document;
  dB.getElementById('cToken').value='ghp_heavy_secret';
  dB.getElementById('cPull').click();
  await new Promise(r=>setTimeout(r,80));
  ok(!dB.getElementById('restoreConfirm').hidden,'拉取云端备份后显示页内确认恢复卡片（不依赖原生弹窗）');
  dB.getElementById('cConfirmOk').click();
  ok(/已从云端恢复/.test(dB.getElementById('mCloud').textContent),'新设备仅凭 Token 从云端恢复成功');
  ok(Object.keys(JSON.parse(wB.localStorage.getItem('bazi_course_seen')||'{}')).length===375,'命理精讲 375 条记录一条不少');
  ok(Object.keys(JSON.parse(wB.localStorage.getItem('guanshan_srs')||'{}')).length===421,'风水 421 条记录一条不少');
  ok(JSON.parse(wB.localStorage.getItem('bazi_cat_stats')||'{}')['财'].a===200,'中文键无损');
  ok(wB.localStorage.getItem('mianyang_scope_v1')==='area:north'&&wB.localStorage.getItem('yst_stat_bazi')===null,'绵阳偏好恢复且看板缓存不带入');

  console.log(`\n${fail?'✗':'✓'} 通过 ${pass} 项，失败 ${fail} 项`);
  process.exit(fail?1:0);
})();
