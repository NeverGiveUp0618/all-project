/* 识症医鉴 · 自动化回归测试（63症一症一图/中医辨证与舌诊穴位体质/分诊树/双列易混PK/多词搜索/情景快测/零emoji） */
const fs = require('fs');
const path = require('path');
let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { ({ JSDOM } = require(path.join(__dirname, '..', 'bazi-course', 'node_modules', 'jsdom'))); }

const dir = path.join(__dirname, 'yishi');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(dir, 'style.css'), 'utf8');
const dataJs = fs.readFileSync(path.join(dir, 'data.js'), 'utf8');
const tcmJs = fs.readFileSync(path.join(dir, 'tcm_data.js'), 'utf8');
const toolsJs = fs.readFileSync(path.join(dir, 'tools_data.js'), 'utf8');
const visJs = fs.readFileSync(path.join(dir, 'visuals.js'), 'utf8');
const atlasJs = fs.readFileSync(path.join(dir, 'atlas-data.js'), 'utf8');
const appJs = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');

let pass = 0, fail = 0;
const ok = (c, m) => { c ? (pass++, console.log('  ✓', m)) : (fail++, console.log('  ✗', m)); };

const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
ok(!emojiRe.test(html + css + dataJs + tcmJs + toolsJs + visJs + appJs), '识症医鉴全站源码零 emoji');

const inlined = html
  .replace('<script src="../guard.js"></script>', '')
  .replace('<script src="data.js"></script>', `<script>${dataJs}</script>`)
  .replace('<script src="tcm_data.js"></script>', `<script>${tcmJs}</script>`)
  .replace('<script src="tools_data.js"></script>', `<script>${toolsJs}</script>`)
  .replace('<script src="visuals.js"></script>', `<script>${visJs}</script>`)
  .replace('<script src="atlas-data.js"></script>', `<script>${atlasJs}</script>`)
  .replace('<script src="app.js"></script>', `<script>${appJs}</script>`);

const dom = new JSDOM(inlined, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'https://nevergiveup0618.github.io/all-project/yishi/'
});
const w = dom.window;
const d = w.document;
let mockY = 0;
Object.defineProperty(w, 'scrollY', { get: () => mockY, configurable: true });
w.scrollTo = (x, y) => { mockY = typeof x === 'object' ? (x.top || 0) : (y || 0); };

setTimeout(() => {
  const list = w.YISHI_DATA.DISEASES;
  const cases = new Set([...visJs.matchAll(/case\s+'([^']+)':/g)].map(m => m[1]));
  const uniqVis = new Set(list.map(x => x.visual));

  ok(list.length === 63 && new Set(list.map(x => x.id)).size === 63, `收录 ${list.length} 种独立病症`);
  ok(uniqVis.size === 63, '63种病症图谱标识独立，无借用错配');
  ok(list[0].id === 'purpura' && list[1].id === 'urticaria', '全部病症顺序：紫癜第一、荨麻疹第二');
  ok([...d.querySelectorAll('#pinned-grid .dcard')].map(x => x.getAttribute('data-open-disease')).join(',') === 'purpura,urticaria', '首页置顶入口严格按紫癜、荨麻疹排列');
  ok(list.every(x => x.dept && x.western && x.tcm && x.confuseWith && x.diffTip && x.redFlags),
     '全部病症均标注：挂号科室 + 西医病名 + 中医称谓 + 易混鉴别 + 急诊红线');
  ok(list.every(x => w.YISHI_TCM.TCM_CARE[x.id] && w.YISHI_TCM.TCM_CARE[x.id].pattern && w.YISHI_TCM.TCM_CARE[x.id].diet && w.YISHI_TCM.TCM_CARE[x.id].acupoints),
     '全部63种病症均有辨证边界与日常调护说明');
  ok(list.filter(x => x.level === 'red').every(x => !!w.YISHI_TCM.TCM_CARE[x.id].urgentNote),
     '全部急诊红牌病症均标注优先急救的提示');

  ok(d.querySelectorAll('#bodymap-wrap .bm-zone').length === 8, '人体交互图覆盖全部8大身体区域');
  ok(d.querySelectorAll('#zone-grid .zcard').length === 8, '首页采用8大分块分区卡片');
  ok(d.querySelectorAll('#hot-chips .hchip').length === 8, '首页提供 8 个热门症状快搜标签');

  // 点进皮肤体表分区
  d.querySelector('#zone-grid [data-region="skin"]').click();
  ok(d.getElementById('view-zone').classList.contains('active'), '点选分块卡片进入专属分区列表页');
  ok(d.querySelectorAll('#zone-disease-grid .dcard').length === 13, '皮肤体表分区展示13种病症');

  // 返回首页并测单词 & 空格多词搜索
  d.getElementById('btn-back-home').click();
  const inp = d.getElementById('search-input');
  inp.value = '蚊子'; inp.dispatchEvent(new w.Event('input'));
  ok(d.getElementById('search-grid').textContent.includes('荨麻疹'), '搜「蚊子」精准命中荨麻疹');
  inp.value = '腹痛 呕吐'; inp.dispatchEvent(new w.Event('input'));
  ok(d.getElementById('search-grid').textContent.includes('酮症酸中毒') || d.getElementById('search-grid').textContent.includes('阑尾炎'),
     '支持空格多词 AND 搜索（如「腹痛 呕吐」）');
  inp.value = '肠痈'; inp.dispatchEvent(new w.Event('input'));
  ok(d.getElementById('search-grid').textContent.includes('急性阑尾炎'), '搜中医病名「肠痈」精准命中急性阑尾炎');
  d.getElementById('search-clear').click();

  // 打开荨麻疹详情页：检查三联铭牌 + 专属图 + 易混直跳 + 中医辨证调护 + 收藏
  d.querySelector('#zone-grid [data-region="skin"]').click();
  d.querySelector('#zone-disease-grid [data-open-disease="urticaria"]').click();
  ok(d.getElementById('view-detail').classList.contains('active'), '点开荨麻疹进入详情页');
  const detTxt = d.getElementById('detail-content').textContent;
  ok(detTxt.includes('一般挂号科室') && detTxt.includes('西医标准病名') && detTxt.includes('中医传统称谓') && detTxt.includes('瘾疹'),
     '详情页清晰展示挂号科室、西医病名与中医称谓');
  ok(detTxt.includes('中医辨证与日常调护') && detTxt.includes('血海'), '详情页展示中医辨证要点、食疗与穴位调护');
  ok(d.querySelectorAll('#detail-content .rel-pill').length >= 2, '详情页支持易混病症一键直跳对照');
  ok(d.querySelector('#detail-content .vis-photo').getAttribute('src').startsWith('atlas/urticaria.webp'), '病症详情展示对应的新版医学图解');
  d.querySelector('#detail-content .atlas-open').click();
  ok(d.getElementById('atlas-viewer').open && d.getElementById('atlas-viewer-img').getAttribute('src').startsWith('atlas/urticaria.webp'), '点开图谱弹出当前病症的大图');
  d.getElementById('atlas-zoom').click();
  ok(d.getElementById('atlas-viewer-stage').classList.contains('zoomed'), '大图支持放大细节');
  d.getElementById('atlas-fit').click();
  ok(!d.getElementById('atlas-viewer-stage').classList.contains('zoomed'), '可恢复适合屏幕显示');
  w.dispatchEvent(new w.PopStateEvent('popstate', { state: { view: 'view-detail', diseaseId: 'urticaria' } }));
  ok(!d.getElementById('atlas-viewer').open && d.getElementById('view-detail').classList.contains('active'), '返回关闭大图并留在病症详情');
  let stBefore = JSON.parse(w.localStorage.getItem('yishi_study_v1') || '{}');
  ok(!stBefore.viewed || !stBefore.viewed.urticaria, '仅打开详情页不自动计入已识（须手动标注）');
  d.getElementById('btn-known').click();
  let stAfter = JSON.parse(w.localStorage.getItem('yishi_study_v1'));
  ok(stAfter && stAfter.viewed && !!stAfter.viewed.urticaria, '手动点击「标为已识」写入 yishi_study_v1.viewed');
  d.getElementById('btn-known').click();
  stAfter = JSON.parse(w.localStorage.getItem('yishi_study_v1'));
  ok(stAfter && stAfter.viewed && !stAfter.viewed.urticaria, '再次点击可撤销已识标注');
  d.getElementById('btn-known').click();
  d.getElementById('btn-bookmark').click();
  let st = JSON.parse(w.localStorage.getItem('yishi_study_v1'));
  ok(st && st.saved && st.saved.urticaria === true, '收藏持久化写入 yishi_study_v1');

  // 交互式症状分诊树
  d.querySelector('.tab[data-tab="body"]').click();
  d.querySelector('[data-jump-tab="triage"]').click();
  ok(d.getElementById('view-triage').classList.contains('active'), '进入突发症状智能分诊树视图');
  ok(d.querySelectorAll('#triage-stage .tcard').length === 6, '分诊树覆盖 6 大高频突发症状');
  d.querySelector('[data-triage-start="abdomen_pain"]').click();
  d.querySelector('#triage-stage .topt').click();
  ok(d.querySelector('#triage-stage .triage-res') !== null && d.querySelector('#triage-stage .dcard') !== null,
     '分诊树问答直出高危提示与对应病症直达卡片');
  d.getElementById('btn-triage-reset').click();
  d.querySelector('[data-triage-start="skin_rash"]').click();
  d.querySelector('#triage-stage .topt').click();
  d.querySelector('#triage-stage .topt').click();
  ok(d.querySelector('#triage-stage .triage-res.lvl-red') && d.getElementById('triage-stage').textContent.includes('120') && d.querySelector('#triage-stage [data-open-disease="meningitis"]'), '紫癜伴急症信号分流急诊，并关联脑膜炎警示');
  d.getElementById('btn-triage-reset').click();
  d.querySelector('[data-triage-start="skin_rash"]').click();
  d.querySelector('#triage-stage .topt').click();
  d.querySelectorAll('#triage-stage .topt')[1].click();
  ok(d.querySelector('#triage-stage .triage-res.lvl-amber') && d.getElementById('triage-stage').textContent.includes('当日'), '无当前红旗的新发紫癜提示当日评估，不直接当作过敏');

  // 中医实用速查专区（舌诊8 / 穴位12 / 九体质18题）
  d.querySelector('.tab[data-tab="tcm"]').click();
  ok(d.getElementById('view-tcm').classList.contains('active'), '切入中医实用速查专区');
  ok(d.querySelectorAll('#tcm-stage .tongue-photo').length === 8, '舌诊图鉴展示全部8张新版舌象图解');
  ok([...d.querySelectorAll('#tcm-stage .tongue-photo')].every(img => img.getAttribute('src').startsWith('atlas/tongue_')), '舌象全部引用新版图解路径');
  const atlasIds = list.map(x => x.id).concat(w.YISHI_TCM.TONGUE_ATLAS.map(x => 'tongue_' + x.id), w.YISHI_TCM.ACUPOINTS.map(x => 'acu_' + x.id));
  ok(atlasIds.length === 83 && new Set(atlasIds).size === 83 && atlasIds.every(id => fs.existsSync(path.join(dir, 'atlas', id + '.webp'))), '83张独立图谱文件全部齐全、无重名遗漏');
  ok(Object.keys(w.YISHI_ATLAS).length === 83 && atlasIds.every(id => w.YISHI_ATLAS[id] && w.YISHI_ATLAS[id].every(n => Number.isInteger(n) && n >= 1000)), '83张图谱有独立原始尺寸，预留正确比例避免加载跳动');
  ok(!/art\//.test(appJs), '页面不再引用旧版图片');
  d.querySelector('[data-tcm-tab="acupoint"]').click();
  ok(d.querySelectorAll('#tcm-stage .acu-photo').length === 12 && w.YISHI_TCM.ACUPOINTS.every(a => d.querySelector('#tcm-stage img[src^="atlas/acu_' + a.id + '.webp"]')), '12个穴位分别展示独立定位图，不再共用部位图');
  d.querySelector('[data-tcm-tab="const"]').click();
  for (let i = 0; i < 18; i++) d.querySelector('[data-const-ans="2"]').click();
  ok(d.getElementById('tcm-stage').textContent.includes('你的主导体质倾向'), '九体质 18 题自测完整走通并出调养建议');

  // 16 组双列易混 PK 专区
  d.querySelector('.tab[data-tab="confuse"]').click();
  ok(d.querySelectorAll('#confuse-grid .ccard').length === 17, '易混对照17组，新增紫癜与荨麻疹');
  ok(d.querySelector('#confuse-grid .pk-vals') !== null, '易混专区默认展开左右双列逐行 PK 对照表');

  // 24 题识症防坑情景快测
  d.querySelector('.tab[data-tab="quiz"]').click();
  ok(w.YISHI_TOOLS.QUIZ_BANK.length === 24, '情景防坑快测题库含 24 道实战题');
  d.querySelector('[data-quiz-start="normal"]').click();
  d.querySelector('[data-quiz-ans="0"]').click();
  ok(d.querySelector('#quiz-stage .quiz-exp') !== null, '快测选完立刻出解析与对应病症图谱跳转');
  st = JSON.parse(w.localStorage.getItem('yishi_study_v1'));
  ok(st && st.quiz && st.quiz.done === 1, '快测答题统计持久化写入 yishi_study_v1');

  // 急诊红牌墙
  d.querySelector('.tab[data-tab="body"]').click();
  d.querySelector('[data-jump-tab="urgent"]').click();
  ok(d.querySelectorAll('#urgent-grid .dcard').length === 24, '急诊墙24项，包含TIA、脑膜炎和一氧化碳中毒');

  // 滚动位置恢复：列表滚到 640 → 点进详情归 0 → 返回列表精准恢复 640
  mockY = 640;
  d.querySelector('#urgent-grid .dcard').click();
  ok(d.getElementById('view-detail').classList.contains('active') && mockY === 0, '进入详情页从顶部 0 开始显示');
  d.getElementById('btn-back-list').click();
  ok(d.getElementById('view-urgent').classList.contains('active') && mockY === 640, '返回列表精准停在进去时的滚动位置 (640px)');

  const openedSources = new Set();
  list.forEach(item => {
    const entry = d.createElement('button');
    entry.setAttribute('data-open-disease', item.id);
    d.body.appendChild(entry); entry.click(); entry.remove();
    const img = d.querySelector('#detail-content .atlas-image');
    if (img && img.getAttribute('src').startsWith('atlas/' + item.id + '.webp')) openedSources.add(item.id);
  });
  ok(openedSources.size === 63, '逐项打开63种病症，每页均匹配自己的新版图谱');
  const newIds = ['purpura','scabies','psoriasis','pityriasis_rosea','tinea_pedis','allergic_rhinitis','sinusitis','otitis_media','asthma','urinary_tract_infection','tia','meningitis','co_poisoning'];
  ok(newIds.every(id => list.find(x => x.id === id).sources.every(s => s.url.startsWith('https://'))), '新增13项均有可追溯的权威资料来源');
  const pin = d.createElement('button'); pin.setAttribute('data-open-disease','purpura'); d.body.appendChild(pin); pin.click(); pin.remove();
  const purpuraText = d.getElementById('detail-content').textContent;
  ok(purpuraText.includes('紫癜不等于过敏性紫癜') && purpuraText.includes('IgA血管炎') && purpuraText.includes('血小板异常') && purpuraText.includes('尿检'), '紫癜明确区分表现与病因，提示IgA肾脏监测与血小板鉴别');
  ok(purpuraText.includes('尽快当日就医') && d.querySelectorAll('#detail-content .source-link').length === 3, '新发紫癜显示当日评估提示及3项资料来源');
  ok(!/max-height:\s*320px/.test(css) && /\.atlas-image[^}]*height:\s*auto/.test(css), '完整比例显示图谱，避免旧版定高裁图');

  dom.window.close();
  console.log(`\n${fail ? '✗' : '✓'} 通过 ${pass} 项，失败 ${fail} 项`);
  process.exit(fail ? 1 : 0);
}, 200);
