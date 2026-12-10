/* 金刚长寿秘笈 · 自动化回归测试（数据/SVG图谱/主题/详情翻页/精修印/带练行功/零emoji） */
const fs = require('fs');
const path = require('path');
let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { ({ JSDOM } = require(path.join(__dirname, '..', 'bazi-course', 'node_modules', 'jsdom'))); }

const dir = path.join(__dirname, 'jingang');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const dataJs = fs.readFileSync(path.join(dir, 'data.js'), 'utf8');
const diagJs = fs.readFileSync(path.join(dir, 'diagrams.js'), 'utf8');
const appJs = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');

let pass = 0, fail = 0;
const ok = (c, m) => { c ? (pass++, console.log('  ✓', m)) : (fail++, console.log('  ✗', m)); };

// 1. 零 emoji 检查（用户明确要求图标全自绘SVG、禁用emoji）
const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
ok(!emojiRe.test(html + dataJs + diagJs + appJs), '全站源码零 emoji（全自绘 SVG 图标）');

// 2. 启动 JSDOM 注入脚本并模拟完整交互
const inlined = html
  .replace('<script src="../guard.js"></script>', '')
  .replace('<script src="data.js"></script>', `<script>${dataJs}</script>`)
  .replace('<script src="diagrams.js"></script>', `<script>${diagJs}</script>`)
  .replace('<script src="app.js"></script>', `<script>${appJs}</script>`);

const dom = new JSDOM(inlined, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'https://nevergiveup0618.github.io/all-project/jingang/'
});
const w = dom.window;
const d = w.document;
let mockY = 0;
Object.defineProperty(w, 'scrollY', { get: () => mockY, configurable: true });
w.scrollTo = (x, y) => { mockY = typeof x === 'object' ? (x.top || 0) : (y || 0); };

setTimeout(() => {
  console.log('\n== 数据与18幅古籍图谱 ==');
  ok(w.JINGANG_DATA.books.jingang.moves.length === 10, '八部金刚功共10式（起势+八部+收功）');
  ok(w.JINGANG_DATA.books.changshou.moves.length === 8, '八部长寿功共8式（原传五部+续三式）');
  ok(w.JINGANG_DATA.allMoves.length === 18, '总计18式招式完整');
  const allSvgOk = w.JINGANG_DATA.allMoves.every(m => {
    const svg = w.JINGANG_DIAGRAMS.renderMoveSVG(m.id);
    return svg.includes('<svg') && svg.includes('dg-qi-flow') && svg.includes('dg-figure');
  });
  const allArtExist = w.JINGANG_DATA.allMoves.every(m => fs.existsSync(path.join(dir, 'art', m.id + '.webp')));
  const allVidExist = w.JINGANG_DATA.allMoves.every(m => fs.existsSync(path.join(dir, 'video', m.id + '.mp4')));
  ok(allArtExist, '全部18式 A100 古代武侠漫画风 WebP 封面齐备');
  ok(allVidExist, '全部18式 Wan2.2 I2V 古代武侠漫画动态循环 MP4 齐备');
  ok(allSvgOk, '全部18式均可独立渲染古籍白描+真气轨迹 SVG（切换备用）');

  console.log('\n== 极简首页、卷册目录与双境主题 ==');
  ok(d.querySelectorAll('.vol-pair .zblk').length === 2 && !!d.getElementById('btn-quick-start'), '首页极简布局：时辰一键开练 + 两卷并排卡片');
  ok(d.querySelectorAll('.tabbar .tab').length === 3, '底栏精简为 3 格（功法/行功/修为）');
  d.querySelector('[data-open-book="jingang"]').click();
  ok(d.getElementById('view-volume').classList.contains('active'), '点启卷进入卷上金刚功专属目录页');
  ok(d.querySelectorAll('#moves-grid .move-card').length === 10, '卷上八部金刚功展示10张招式卡');
  d.querySelector('[data-book-tab="changshou"]').click();
  ok(d.querySelectorAll('#moves-grid .move-card').length === 8, '切换卷下展示八部长寿功8张招式卡');
  ok(d.documentElement.getAttribute('data-theme') === 'paper', '默认古籍宣纸卷');
  d.getElementById('btn-theme').click();
  ok(d.documentElement.getAttribute('data-theme') === 'ink', '点击可切换玄墨鎏金卷');

  console.log('\n== 招式秘笈详情、步骤定格、易错红黑榜、翻页与精修朱印 ==');
  d.querySelector('#moves-grid .move-card').click();
  ok(d.getElementById('view-detail').classList.contains('active'), '点击招式进入秘笈详情页');
  ok(d.querySelector('#detail-content .sp-title').textContent.includes('窃吃昆仑长生酒'), '首式标题正确');
  ok(d.querySelectorAll('#detail-content .pf-box').length === 2, '每式均展示易错红黑榜（避坑+正解）');
  d.querySelector('#detail-step-list .step-item[data-step-idx="1"]').click();
  ok(d.querySelector('#detail-step-list .step-item[data-step-idx="1"]').classList.contains('active'), '点选身法步骤可定格对应动作帧');
  d.getElementById('btn-toggle-master').click();
  let st = JSON.parse(w.localStorage.getItem('jingang_practice_v1'));
  ok(st && st.mastered && st.mastered['cs-1'] === true, '盖精修朱印后已持久化到 jingang_practice_v1');
  d.getElementById('btn-next-move').click();
  ok(d.querySelector('#detail-content .sp-title').textContent.includes('升降日月任督走'), '下一式翻页正常');
  d.getElementById('btn-back-books').click();
  d.getElementById('btn-open-scroll').click();
  ok(d.getElementById('view-scroll').classList.contains('active') && d.querySelectorAll('#scroll-sheet .sc-tile').length === 8, '一卷全览古籍长卷正常展示');

  console.log('\n== 经络速查、心法总纲与修为录 ==');
  d.querySelector('.tab[data-tab="books"]').click();
  d.querySelector('[data-jump-tab="meridian"]').click();
  ok(d.querySelectorAll('#meridian-grid .mer-card').length === 6, '经络速查6大脏腑方向完整');
  ok(d.querySelectorAll('#doctrine-list .doc-card').length === 5, '道长心法总纲5篇完整');
  d.getElementById('btn-mer-back').click();
  d.querySelector('.tab[data-tab="record"]').click();
  ok(d.querySelectorAll('#stamp-wall .sw-item').length === 18, '修为录展示全部18式印记墙');
  ok(d.getElementById('realm-card').textContent.includes('1/18'), '精修印记计数准确');

  console.log('\n== 带练行功台（语音开关/大字禅境/不自动计次）与手动体感标注 ==');
  d.querySelector('.tab[data-tab="practice"]').click();
  d.querySelector('#prac-suite-grid [data-suite="changshou5"]').click();
  d.getElementById('btn-start-prac').click();
  ok(!d.getElementById('prac-stage').hidden, '点击启功进入带练行功舞台');
  d.getElementById('btn-st-voice').click();
  ok(d.getElementById('btn-st-voice').textContent === '指令关' && w.localStorage.getItem('jingang_voice_v1') === '0', '行功台语音指令开关独立可控并持久化');
  d.getElementById('btn-st-zen').click();
  ok(d.getElementById('prac-stage').classList.contains('zen'), '远距大字禅境模式切换正常');
  // 模拟从带练直接切走/返回，必须立刻停掉行功舞台与语音计时器
  d.querySelector('.tab[data-tab="books"]').click();
  ok(d.getElementById('prac-stage').hidden, '离开行功台立刻停止带练并关闭语音计时器');
  // 重新开一轮并验证完整收功不自动计次
  d.querySelector('.tab[data-tab="practice"]').click();
  d.getElementById('btn-start-prac').click();
  // 连续点下一式直至圆满收功
  for (let i = 0; i < 5; i++) d.getElementById('btn-st-next').click();
  ok(!d.getElementById('prac-done').hidden, '完整行功后展示功德圆满印记卡');
  st = JSON.parse(w.localStorage.getItem('jingang_practice_v1'));
  ok(!st.sessions && (!st.logs || st.logs.length === 0), '带练结束不自动计次（严格交由用户手动标注）');
  // 手动标注一次金刚功（带体感标签与备注），再验证删除撤销
  d.querySelector('.tab[data-tab="record"]').click();
  d.querySelector('#feel-tags [data-feel="周身微汗"]').click();
  d.getElementById('manual-note').value = '晨练7遍';
  d.getElementById('btn-log-jg').click();
  st = JSON.parse(w.localStorage.getItem('jingang_practice_v1'));
  ok(st.sessions === 1 && st.logs.length === 1 && st.logs[0].note === '晨练7遍' && st.logs[0].feels.includes('周身微汗'), '手动标注行功成功并保存体感标签与备注');
  d.querySelector('#log-list [data-del-log="0"]').click();
  st = JSON.parse(w.localStorage.getItem('jingang_practice_v1'));
  ok(st.sessions === 0 && st.logs.length === 0, '手动删除撤销行功记录正常');

  // 滚动位置恢复：卷册目录滚到 520 → 点进招式详情归 0 → 返回目录精准恢复 520
  d.querySelector('.tab[data-tab="books"]').click();
  d.querySelector('[data-open-book="jingang"]').click();
  mockY = 520;
  d.querySelector('#moves-grid .move-card').click();
  ok(d.getElementById('view-detail').classList.contains('active') && mockY === 0, '金刚长寿进入招式详情页从顶部 0 显示');
  d.getElementById('btn-back-books').click();
  ok(d.getElementById('view-volume').classList.contains('active') && mockY === 520, '金刚长寿返回目录精准恢复进去时的滚动位置 (520px)');

  dom.window.close();
  console.log(`\n${fail ? '✗' : '✓'} 通过 ${pass} 项，失败 ${fail} 项`);
  process.exit(fail ? 1 : 0);
}, 200);
