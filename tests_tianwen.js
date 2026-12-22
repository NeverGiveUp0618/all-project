/* 浑天星象（易学天文3D原理教学仪 V3）自动化回归测试 */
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

  // 1. 数据完整性（纯原理教学，无做题题库）
  ok(D.MANSIONS.length === 28, '完整收录二十八星宿（28/28）');
  const qCounts = ['east', 'north', 'west', 'south'].map(q => D.MANSIONS.filter(m => m.quad === q).length);
  ok(qCounts.every(n => n === 7), '四象（青龙/玄武/白虎/朱雀）各 7 宿均衡准确');
  ok(D.BIG_DIPPER.length === 7, '北斗七星真实 J2000 坐标完整');
  ok(D.LESSONS.length === 7 && !D.QUIZ_BANK, '含 7 篇易学天文底层原理精讲，且按用户要求完全移除考题测验');

  // 2. 真实天文历算 + 地平坐标 + 大六壬中气换月将与十二天将顺逆核验
  const cases = [
    ['2026-02-22T04:00:00Z', '登明', '亥', 330, 360, '雨水后月将＝登明(亥)'],
    ['2026-03-22T04:00:00Z', '河魁', '戌', 0, 30, '春分后月将＝河魁(戌)'],
    ['2026-06-22T04:00:00Z', '小吉', '未', 90, 120, '夏至后月将＝小吉(未)'],
    ['2026-09-24T04:00:00Z', '天罡', '辰', 180, 210, '秋分后月将＝天罡(辰)'],
    ['2026-12-22T12:00:00Z', '大吉', '丑', 270, 300, '冬至后月将＝大吉(丑)']
  ];
  cases.forEach(([iso, name, zhi, lo, hi, desc]) => {
    const snap = A.computeSnapshot(new Date(iso), 104.74, D.MANSIONS, 31.46);
    ok(snap.sun.lon >= lo && snap.sun.lon < hi && snap.terms.yuejiang.name === name && snap.terms.yuejiang.zhi === zhi,
       `${desc}（黄经 ${snap.sun.lon.toFixed(1)}°）`);
  });

  // 地平坐标（绵阳北极星仰角 = 31.46° 正北 0°）与太阳日轨迹
  const pol = A.eqToHoriz(0, 90, 120, 31.46);
  ok(Math.abs(pol.alt - 31.46) < 0.05 && (pol.az < 1 || pol.az > 359), '地平坐标转换精确：绵阳北极星正北仰角 31.46°');
  const arc = A.computeDaySunArc(new Date('2026-06-21T05:00:00Z'), 31.46, 104.74);
  const maxAlt = Math.max(...arc.map(p => p.alt));
  ok(arc.length === 49 && maxAlt > 80 && maxAlt < 84, `夏至绵阳正午太阳仰角弧线准确（最高 ${maxAlt.toFixed(1)}°）`);
  const sunStats = A.computeDaySunStats(new Date('2026-06-21T05:00:00Z'), 31.46, 104.74);
  ok(sunStats.daylightHours > 13.5 && sunStats.daylightHours < 14.8 && sunStats.maxAlt > 80,
     `夏至绵阳白昼时长与日出日落计算准确（白昼 ${sunStats.daylightHours.toFixed(1)}h）`);
  const ecDate = A.findNextEclipse(new Date('2026-01-01T00:00:00Z'), 'lunar');
  const ecSnap = A.computeSnapshot(ecDate, 104.74, D.MANSIONS, 31.46);
  ok(Math.abs(ecSnap.moon.lat) < 0.85, `月全食搜索精准命中交点附近（黄纬 ${ecSnap.moon.lat.toFixed(2)}°）`);

  // 大六壬十二天将与昼夜贵人顺逆
  const snapDay = A.computeSnapshot(new Date('2026-06-22T05:00:00Z'), 104.74, D.MANSIONS, 31.46);
  const gen = A.computeLiurenGenerals(snapDay.tianpan, '甲', snapDay.tst.shichenIdx);
  ok(gen.isDay === true && gen.guirenZhi === '丑' && Object.keys(gen.mapByDi).length === 12,
     '大六壬甲日昼占自动取昼贵「丑」并顺/逆布全十二天将');

  // 五纬与月相校验
  const snapNow = A.computeSnapshot(new Date('2026-12-21T12:00:00Z'), 104.74, D.MANSIONS, 31.46);
  ok(snapNow.planets.length === 5 && snapNow.planets.every(p => Number.isFinite(p.geoLon) && Number.isFinite(p.helio.x)),
     '五大行星（水金火木土）开普勒日心与地心坐标计算全部有效');
  ok(snapNow.moon.illum >= 0 && snapNow.moon.illum <= 1 && snapNow.moon.distKm > 350000 && snapNow.moon.distKm < 420000,
     `月球位置、月相照明与地月距离合理（${snapNow.moon.distKm} km）`);

  // 3. V3 六大单焦点专题 + 生辰天象还原 + 地面仰望交互验证
  ok(d.querySelectorAll('#topic-nav .tbtn').length === 6, '顶部清爽六大天文专题导航条齐全（含地面仰望，6/6）');
  ok(d.getElementById('birth-drawer').hidden === true && d.getElementById('ctrl-drawer').hidden === true,
     '「生辰天象」与「图层」折叠抽屉默认收起，主界面清爽');
  d.getElementById('btn-birth').click();
  ok(d.getElementById('birth-drawer').hidden === false && d.querySelectorAll('#birth-summary .bcell').length === 5,
     '点击「生辰天象」展开并显示 5 格此刻天象×易学原理速览卡');
  d.querySelector('[data-preset="winter-mid"]').click();
  ok(d.getElementById('hud-tl').textContent.includes('大吉(丑)'), '点击经典生辰/时刻「冬至子夜」立即还原大吉(丑)天象');
  d.getElementById('btn-birth').click();

  // 专题一：六壬天地盘
  ok(d.querySelectorAll('.stage-nav .snav').length === 5 && d.getElementById('btn-3d-full') !== null,
     '3D 舞台具备全方位聚焦漫游栏与全屏漫游开关');
  ok(d.querySelector('#topic-slider[data-slider="daymin"]') !== null && d.querySelectorAll('#topic-dock button.guide-item[data-demo]').length === 3,
     '专题一（六壬天地盘）渲染 24 小时自转滑块与 3 条一键演示观察卡');

  // 专题二：地面仰望天穹
  d.querySelector('#topic-nav [data-topic="horizon"]').click();
  ok(d.querySelector('#topic-dock [data-set-hour="13"]') !== null && d.querySelectorAll('.stage-nav .snav').length === 5,
     '专题二（地面仰望）渲染日出/正午/日落/深夜快切与地平 5 键漫游栏');

  // 专题三/四/五/六
  d.querySelector('#topic-nav [data-topic="season"]').click();
  ok(d.querySelector('#topic-slider[data-slider="doy"]') !== null, '专题三（黄赤节气）切换为 365 天公转滑块');
  d.querySelector('#topic-nav [data-topic="moon"]').click();
  d.querySelector('[data-jump="fullmoon"]').click();
  ok(d.getElementById('hud-moon').textContent.includes('望'), '专题四（月相潮汐）一键快跳满月正常');
  d.querySelector('#topic-nav [data-topic="stars"]').click();
  ok(d.querySelector('#topic-dock [data-star-quad="east"].active') !== null, '专题五（星宿北斗）默认只点亮青龙七宿');
  d.querySelector('#topic-nav [data-topic="solar"]').click();
  ok(d.querySelector('#topic-slider[data-slider="year12"]') !== null, '专题六（太阳系五纬）切换为 12 年岁星滑块');

  // 视图二：大六壬天地盘 + 日干切换 + 十二天将
  d.querySelector('.tab[data-tab="liuren"]').click();
  ok(d.getElementById('view-liuren').classList.contains('active') && d.querySelectorAll('#liuren-panel .gan-btn').length === 10,
     '大六壬天地盘支持十天干切换与实时十二天将顺逆演示');
  d.querySelector('#liuren-panel [data-day-gan="丙"]').click();
  ok(d.getElementById('liuren-panel').textContent.includes('丙日'), '点击切换日干「丙」实时刷新昼夜贵人与天将排布');

  // 视图三：二十八星宿（含实时星官连线缩略 SVG + 宫位快查 + 手动标已识）
  d.querySelector('.tab[data-tab="mansions"]').click();
  ok(d.querySelectorAll('#mansions-grid .mcard').length === 7 && d.querySelectorAll('#mansions-grid .mcard-sky').length === 7,
     '青龙七宿卡片及真实星官连线缩略 SVG 全部正常渲染');
  ok(d.getElementById('btn-3d-play') !== null && d.getElementById('xiu-search') !== null,
     '全屏舞台播/停控制钮与 28 宿搜索框齐全');
  d.querySelector('[data-toggle-xiu="jiao"]').click();
  let st = JSON.parse(w.localStorage.getItem('tianwen_study_v1'));
  ok(st && st.mansions && !!st.mansions.jiao, '手动标注已识星宿写入 tianwen_study_v1');

  // 视图四：7 篇纯原理精讲（无考题）+ 直连 3D 演示
  d.querySelector('.tab[data-tab="lore"]').click();
  ok(d.querySelectorAll('#lore-stage .lesson-card').length === 7 && d.querySelector('[data-tw-quiz-start]') === null,
     '渲染全部 7 篇易学天文原理精讲，且页面零考题按钮');
  d.querySelector('[data-toggle-lesson="horizon_sky"]').click();
  st = JSON.parse(w.localStorage.getItem('tianwen_study_v1'));
  ok(st && !!st.lessons.horizon_sky, '原理手动标注已悟持久化正常');
  d.querySelector('[data-open-lesson-topic="horizon"]').click();
  ok(d.getElementById('view-sky').classList.contains('active') && d.querySelector('#topic-nav [data-topic="horizon"].active') !== null,
     '点击原理卡「在 3D 中看演示」直接切回对应 3D 教学专题');

  dom.window.close();
  console.log(`\n${fail ? '✗' : '✓'} 通过 ${pass} 项，失败 ${fail} 项`);
  process.exit(fail ? 1 : 0);
}, 200);
