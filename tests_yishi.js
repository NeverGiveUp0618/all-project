/* 识症医鉴 · 自动化回归测试（数据完整性/中西医名与挂号科/人体交互图/搜索/易混/急诊红牌/零emoji） */
const fs = require('fs');
const path = require('path');
let JSDOM;
try { ({ JSDOM } = require('jsdom')); }
catch (e) { ({ JSDOM } = require(path.join(__dirname, '..', 'bazi-course', 'node_modules', 'jsdom'))); }

const dir = path.join(__dirname, 'yishi');
const html = fs.readFileSync(path.join(dir, 'index.html'), 'utf8');
const dataJs = fs.readFileSync(path.join(dir, 'data.js'), 'utf8');
const visJs = fs.readFileSync(path.join(dir, 'visuals.js'), 'utf8');
const appJs = fs.readFileSync(path.join(dir, 'app.js'), 'utf8');

let pass = 0, fail = 0;
const ok = (c, m) => { c ? (pass++, console.log('  ✓', m)) : (fail++, console.log('  ✗', m)); };

const emojiRe = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{26FF}\u{2700}-\u{27BF}]/u;
ok(!emojiRe.test(html + dataJs + visJs + appJs), '识症医鉴全站源码零 emoji');

const inlined = html
  .replace('<script src="../guard.js"></script>', '')
  .replace('<script src="data.js"></script>', `<script>${dataJs}</script>`)
  .replace('<script src="visuals.js"></script>', `<script>${visJs}</script>`)
  .replace('<script src="app.js"></script>', `<script>${appJs}</script>`);

const dom = new JSDOM(inlined, {
  runScripts: 'dangerously',
  pretendToBeVisual: true,
  url: 'https://nevergiveup0618.github.io/all-project/yishi/'
});
const w = dom.window;
const d = w.document;
w.scrollTo = () => {};

setTimeout(() => {
  const list = w.YISHI_DATA.DISEASES;
  ok(list.length >= 42, `收录 ${list.length} 种常见高危与易混病症`);
  ok(list.every(x => x.dept && x.western && x.tcm && x.confuseWith && x.diffTip && x.redFlags),
     '全部病症均标注：挂号科室 + 西医病名 + 中医称谓 + 易混鉴别 + 急诊红线');
  ok(d.querySelectorAll('#bodymap-wrap .bm-zone').length === 8, '人体交互图覆盖全部8大身体区域');
  ok(d.querySelectorAll('#zone-grid .zcard').length === 8, '首页采用8大分块分区卡片（不一股脑铺开50条）');

  // 点进皮肤体表分区
  d.querySelector('#zone-grid [data-region="skin"]').click();
  ok(d.getElementById('view-zone').classList.contains('active'), '点选分块卡片进入专属分区列表页');
  ok(d.querySelectorAll('#zone-disease-grid .dcard').length === 8, '皮肤体表分区仅展示本区8种病症');

  // 返回首页并测搜索：搜“蚊子咬”、搜中医病名“肠痈”
  d.getElementById('btn-back-home').click();
  const inp = d.getElementById('search-input');
  inp.value = '蚊子'; inp.dispatchEvent(new w.Event('input'));
  ok(d.getElementById('search-grid').textContent.includes('荨麻疹'), '搜「蚊子」精准命中荨麻疹');
  inp.value = '肠痈'; inp.dispatchEvent(new w.Event('input'));
  ok(d.getElementById('search-grid').textContent.includes('急性阑尾炎'), '搜中医病名「肠痈」精准命中急性阑尾炎');
  d.getElementById('search-clear').click();

  // 从皮肤分区打开荨麻疹详情页，检查三联铭牌 + 直观对比图 + 收藏
  d.querySelector('#zone-grid [data-region="skin"]').click();
  d.querySelector('#zone-disease-grid [data-open-disease="urticaria"]').click();
  ok(d.getElementById('view-detail').classList.contains('active'), '点开荨麻疹进入详情页');
  const detTxt = d.getElementById('detail-content').textContent;
  ok(detTxt.includes('一般挂号科室') && detTxt.includes('西医标准病名') && detTxt.includes('中医传统称谓') && detTxt.includes('瘾疹'),
     '详情页清晰展示挂号科室、西医病名与中医称谓');
  ok(d.querySelector('#detail-content .vis-svg') !== null, '详情页渲染直观临床特征对比 SVG 图谱');
  d.getElementById('btn-bookmark').click();
  const st = JSON.parse(w.localStorage.getItem('yishi_study_v1'));
  ok(st && st.saved && st.saved.urticaria === true, '收藏持久化写入 yishi_study_v1');

  // 易混专区 & 急诊红牌墙
  d.querySelector('.tab[data-tab="confuse"]').click();
  ok(d.querySelectorAll('#confuse-grid .ccard').length === 12, '易混对照专区展示12组高频防坑对照');
  d.querySelector('.tab[data-tab="urgent"]').click();
  ok(d.querySelectorAll('#urgent-grid .dcard').length >= 12, '急诊红牌墙汇总全部致命急症');

  dom.window.close();
  console.log(`\n${fail ? '✗' : '✓'} 通过 ${pass} 项，失败 ${fail} 项`);
  process.exit(fail ? 1 : 0);
}, 200);
