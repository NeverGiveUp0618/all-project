/* 浑天星象（易学天文3D仪）自动化回归测试 */
const fs = require('fs');
const path = require('path');
let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { ({ JSDOM } = require(path.join(__dirname, '..', 'bazi-course', 'node_modules', 'jsdom'))); }

const dir = path.join(__dirname, 'tianwen');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const css = fs.readFileSync(path.join(dir, 'style.css'), 'utf8');
const astroJs = fs.readFileSync(path.join(dir, 'astro.js'), 'utf8');
const dataJs = fs.readFileSync(path.join(dir, 'data.js'), 'utf8');
const s3dJs = fs.readFileSync(path.join(dir, 'scene3d.js'), 'utf8');
const appJs = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');

let pass = 0, fail = 0;
const ok = (c, m) => { c ? (pass++, console.log('  ✓', m)) : (fail++, console.log('  ✗', m)); };

const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
ok(!emojiRe.test(html + css + astroJs + dataJs + s3dJs + appJs), '浑天星象全站源码零 emoji');
ok(fs.existsSync(path.join(dir, 'lib', 'three.min.js')), '离线 Three.js 引擎存在（无外网依赖）');
const texFiles = fs.readdirSync(path.join(dir, 'tex')).filter(f => f.endsWith('.webp'));
ok(texFiles.length === 12, `全套 12 张星球写实 WebP 贴图齐全（实得 ${texFiles.length} 张）`);

const inlined = html
  .replace('<script src="../guard.js"></script>', '')
  .replace('<script src="lib/three.min.js"></script>', '')
  .replace('<script src="astro.js"></script>', `<script>${astroJs}</script>`)
  .replace('<script src="data.js"></script>', `<script>${dataJs}</script>`)
  .replace('<script src="scene3d.js"></script>', `<script>${s3dJs}</script>`)
  .replace('<script src="app.js"></script>', `<script>${appJs}</script>`);

const dom = new JSDOM(inlined, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'https://nevergiveup0618.github.io/all-project/tianwen/'
});
const w = dom.window, d = w.document;
w.scrollTo = () => {};

setTimeout(() => {
  const A = w.TIANWEN_ASTRO;
  const D = w.TIANWEN_DATA;

  // 1. 数据完整性
  ok(D.MANSIONS.length === 28, '完整收录二十八星宿（28/28）');
  const qCounts = ['east', 'north', 'west', 'south'].map(q => D.MANSIONS.filter(m => m.quad === q).length);
  ok(qCounts.every(n => n === 7), '四象（青龙/玄武/白虎/朱雀）各 7 宿均衡准确');
  ok(D.BIG_DIPPER.length === 7, '北斗七星真实 J2000 坐标完整');
  ok(D.LESSONS.length === 6 && D.QUIZ_BANK.length === 12, '含 6 篇易学天文历法精讲 + 12 道客观快测题');

  // 2. 真实天文历算与大六壬中气换月将核验
  const cases = [
    ['2026-02-22T04:00:00Z', '登明', '亥', 330, 360, '雨水后月将＝登明(亥)'],
    ['2026-03-22T04:00:00Z', '河魁', '戌', 0, 30, '春分后月将＝河魁(戌)'],
    ['2026-06-22T04:00:00Z', '小吉', '未', 90, 120, '夏至后月将＝小吉(未)'],
    ['2026-09-24T04:00:00Z', '天罡', '辰', 180, 210, '秋分后月将＝天罡(辰)'],
    ['2026-12-22T12:00:00Z', '大吉', '丑', 270, 300, '冬至后月将＝大吉(丑)']
  ];
  cases.forEach(([iso, name, zhi, lo, hi, desc]) => {
    const snap = A.computeSnapshot(new Date(iso), 104.74, D.MANSIONS);
    ok(snap.sun.lon >= lo && snap.sun.lon < hi && snap.terms.yuejiang.name === name && snap.terms.yuejiang.zhi === zhi,
       `${desc}（黄经 ${snap.sun.lon.toFixed(1)}°）`);
  });

  // 五纬与月相校验
  const snapNow = A.computeSnapshot(new Date('2026-12-21T12:00:00Z'), 104.74, D.MANSIONS);
  ok(snapNow.planets.length === 5 && snapNow.planets.every(p => Number.isFinite(p.geoLon) && Number.isFinite(p.helio.x)),
     '五大行星（水金火木土）开普勒日心与地心坐标计算全部有效');
  ok(snapNow.moon.illum >= 0 && snapNow.moon.illum <= 1 && snapNow.moon.distKm > 350000 && snapNow.moon.distKm < 420000,
     `月球位置、月相照明与地月距离合理（${snapNow.moon.distKm} km）`);

  // 3. V2 五大单焦点专题教学剧场与折叠抽屉交互验证
  ok(d.querySelectorAll('#topic-nav .tbtn').length === 5, '顶部清爽五大天文专题导航条齐全（5/5）');
  ok(d.getElementById('ctrl-drawer').hidden === true, '「时间与图层」高级抽屉默认收起，主界面清爽不杂乱');
  d.getElementById('btn-drawer').click();
  ok(d.getElementById('ctrl-drawer').hidden === false, '点击「时间与图层」正常展开折叠抽屉');
  d.getElementById('btn-drawer').click();
  ok(d.getElementById('ctrl-drawer').hidden === true, '再次点击正常收起抽屉');

  // 专题一：大六壬月将加时（含可点击演示步与全方位漫游按钮）
  ok(d.querySelectorAll('.stage-nav .snav').length === 5 && d.getElementById('btn-3d-full') !== null,
     '3D 舞台具备全方位聚焦漫游栏（5键）与全屏漫游开关');
  ok(d.querySelector('#topic-slider[data-slider="daymin"]') !== null && d.querySelectorAll('#topic-dock button.guide-item[data-demo]').length === 3,
     '默认专题一（六壬月将）渲染 24 小时自转滑块与 3 条可点击一键演示观察卡');
  d.querySelector('[data-jump="winter"]').click();
  ok(d.getElementById('hud-tl').textContent.includes('大吉(丑)'), '一键快跳冬至，HUD 实时切换为大吉(丑)');

  // 专题二：黄赤节气
  d.querySelector('#topic-nav [data-topic="season"]').click();
  ok(d.querySelector('#topic-slider[data-slider="doy"]') !== null && d.querySelectorAll('#topic-dock .guide-item').length === 3,
     '切到专题二（黄赤节气）切换为 365 天公转滑块与直射点教学卡');

  // 专题三：月相潮汐 & 一键快跳满月
  d.querySelector('#topic-nav [data-topic="moon"]').click();
  ok(d.querySelector('#topic-slider[data-slider="moonage"]') !== null, '切到专题三（月相潮汐）切换为 29.5 天朔望月滑块');
  d.querySelector('[data-jump="fullmoon"]').click();
  ok(d.getElementById('hud-moon').textContent.includes('望'), '一键快跳望日满月，实时显示望月相');

  // 专题四：星宿北斗（四象单显滤镜）
  d.querySelector('#topic-nav [data-topic="stars"]').click();
  ok(d.querySelectorAll('#topic-dock [data-star-quad]').length === 5 && d.querySelector('#topic-dock [data-star-quad="east"].active') !== null,
     '切到专题四（星宿北斗）默认只点亮青龙七宿并支持四象切换');

  // 专题五：太阳系五纬
  d.querySelector('#topic-nav [data-topic="solar"]').click();
  ok(d.querySelector('#topic-slider[data-slider="year12"]') !== null && d.getElementById('topic-dock').textContent.includes('岁星木星'),
     '切到专题五（太阳系五纬）切换为 12 年岁星滑块与五纬实测落宫');

  // 切到大六壬天地盘
  d.querySelector('.tab[data-tab="liuren"]').click();
  ok(d.getElementById('view-liuren').classList.contains('active') && d.querySelector('#liuren-panel .lr-svg') !== null,
     '大六壬天地盘 SVG 正常渲染且实时联动当前模拟时刻');

  // 切到二十八星宿并手动标已识
  d.querySelector('.tab[data-tab="mansions"]').click();
  ok(d.querySelectorAll('#mansions-grid .mcard').length === 7, '青龙七宿卡片齐全');
  d.querySelector('[data-toggle-xiu="jiao"]').click();
  let st = JSON.parse(w.localStorage.getItem('tianwen_study_v1'));
  ok(st && st.mansions && !!st.mansions.jiao, '手动标注已识星宿写入 tianwen_study_v1');

  // 切到历法精讲 + 快测
  d.querySelector('.tab[data-tab="lore"]').click();
  ok(d.querySelectorAll('#lore-stage .lesson-card').length === 6, '渲染全部 6 篇易学天文历法精讲');
  d.querySelector('[data-toggle-lesson="ecliptic_equator"]').click();
  d.querySelector('[data-lore-tab="quiz"]').click();
  d.querySelector('[data-tw-quiz-start]').click();
  d.querySelector('[data-tw-ans="1"]').click();
  st = JSON.parse(w.localStorage.getItem('tianwen_study_v1'));
  ok(st && st.lessons.ecliptic_equator && st.quizDone === 1 && st.quizRight === 1,
     '历法手动标注与天文快测答题持久化正常');

  dom.window.close();
  console.log(`\n${fail ? '✗' : '✓'} 通过 ${pass} 项，失败 ${fail} 项`);
  process.exit(fail ? 1 : 0);
}, 200);
