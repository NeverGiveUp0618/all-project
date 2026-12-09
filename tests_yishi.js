/* 识症医鉴 · 自动化回归测试（50症一症一图/中医辨证与舌诊穴位体质/分诊树/双列易混PK/多词搜索/情景快测/零emoji） */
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

  ok(list.length === 50, `收录 ${list.length} 种常见高危与易混病症`);
  ok(uniqVis.size === 50 && list.every(x => cases.has(x.visual)),
     '50 种病症全部拥有独立专属 SVG 图谱（零占位、零借用错配）');
  ok(list.every(x => x.dept && x.western && x.tcm && x.confuseWith && x.diffTip && x.redFlags),
     '全部病症均标注：挂号科室 + 西医病名 + 中医称谓 + 易混鉴别 + 急诊红线');
  ok(list.every(x => w.YISHI_TCM.TCM_CARE[x.id] && w.YISHI_TCM.TCM_CARE[x.id].pattern && w.YISHI_TCM.TCM_CARE[x.id].diet && w.YISHI_TCM.TCM_CARE[x.id].acupoints),
     '全部 50 种病症均补齐中医辨证要点、饮食起居与穴位调护');
  ok(list.filter(x => x.level === 'red').every(x => !!w.YISHI_TCM.TCM_CARE[x.id].urgentNote),
     '全部 21 项急诊红牌病症均标注「先西医抢救/120」底线警示');

  ok(d.querySelectorAll('#bodymap-wrap .bm-zone').length === 8, '人体交互图覆盖全部8大身体区域');
  ok(d.querySelectorAll('#zone-grid .zcard').length === 8, '首页采用8大分块分区卡片');
  ok(d.querySelectorAll('#hot-chips .hchip').length === 8, '首页提供 8 个热门症状快搜标签');

  // 点进皮肤体表分区
  d.querySelector('#zone-grid [data-region="skin"]').click();
  ok(d.getElementById('view-zone').classList.contains('active'), '点选分块卡片进入专属分区列表页');
  ok(d.querySelectorAll('#zone-disease-grid .dcard').length === 8, '皮肤体表分区展示本区8种病症');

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
  ok(d.querySelector('#detail-content .vis-photo') !== null, '体表可见病症默认展示 A100 写实临床科普图');
  d.querySelector('[data-toggle-vis]').click();
  ok(d.querySelector('#detail-content .vis-svg') !== null, '详情页可一键切换回简明要点 SVG 图谱');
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

  // 中医实用速查专区（舌诊8 / 穴位12 / 九体质18题）
  d.querySelector('.tab[data-tab="tcm"]').click();
  ok(d.getElementById('view-tcm').classList.contains('active'), '切入中医实用速查专区');
  ok(d.querySelectorAll('#tcm-stage .tongue-photo').length === 8, '舌诊图鉴默认展示全部 8 张写实舌象 WebP 图');
  d.querySelector('[data-toggle-tongue]').click();
  ok(d.querySelectorAll('#tcm-stage .tongue-svg').length === 8, '舌诊图鉴支持一键切换回 8 种简明 SVG 示意图');
  const artFiles = fs.readdirSync(path.join(dir, 'art')).filter(f => f.endsWith('.webp'));
  ok(artFiles.length === 20, `yishi/art/ 目录齐全存在全部 ${artFiles.length} 张审定写实 WebP 图`);
  d.querySelector('[data-tcm-tab="acupoint"]').click();
  ok(d.querySelectorAll('#tcm-stage .acu-svg').length === 12, '家庭穴位渲染全部 12 个穴位定位图');
  d.querySelector('[data-tcm-tab="const"]').click();
  for (let i = 0; i < 18; i++) d.querySelector('[data-const-ans="2"]').click();
  ok(d.getElementById('tcm-stage').textContent.includes('你的主导体质倾向'), '九体质 18 题自测完整走通并出调养建议');

  // 16 组双列易混 PK 专区
  d.querySelector('.tab[data-tab="confuse"]').click();
  ok(d.querySelectorAll('#confuse-grid .ccard').length === 16, '易混对照专区扩容至 16 组高频防坑对照');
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
  ok(d.querySelectorAll('#urgent-grid .dcard').length === 21, '急诊红牌墙汇总全部 21 项致命急症');

  // 滚动位置恢复：列表滚到 640 → 点进详情归 0 → 返回列表精准恢复 640
  mockY = 640;
  d.querySelector('#urgent-grid .dcard').click();
  ok(d.getElementById('view-detail').classList.contains('active') && mockY === 0, '进入详情页从顶部 0 开始显示');
  d.getElementById('btn-back-list').click();
  ok(d.getElementById('view-urgent').classList.contains('active') && mockY === 640, '返回列表精准停在进去时的滚动位置 (640px)');

  dom.window.close();
  console.log(`\n${fail ? '✗' : '✓'} 通过 ${pass} 项，失败 ${fail} 项`);
  process.exit(fail ? 1 : 0);
}, 200);
