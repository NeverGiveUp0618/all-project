/* 易术堂 · 《浑天星象》V3 六大单焦点原理教学剧场 + 地面仰望天穹 + 生辰还原 + 转动天盘 */
(function () {
  'use strict';

  var ASTRO = window.TIANWEN_ASTRO;
  var DATA = window.TIANWEN_DATA;
  var T3D = window.TIANWEN_3D;
  var STORE_KEY = 'tianwen_study_v1';

  var state = loadState();
  var simMs = Date.now();
  var playing = false;
  var speedSecPerSec = 7200;
  var cityId = 'mianyang';
  var activeTopic = 'liuren'; // 'liuren' | 'horizon' | 'season' | 'moon' | 'stars' | 'solar'
  var starQuadFilter = 'east';
  var activeQuad = 'east';
  var xiuQuery = '';
  var dayGan = '甲';
  var scrollPos = {};
  var engine = null;
  var latestSnap = null;
  var lastTickTs = 0;

  function $(id) { return document.getElementById(id); }
  function getScrollTop() { return window.scrollY || window.pageYOffset || (document.documentElement && document.documentElement.scrollTop) || 0; }
  function applyScroll(y) {
    try { window.scrollTo(0, y || 0); } catch (e) {}
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(function () { try { window.scrollTo(0, y || 0); } catch (e) {} });
  }

  function loadState() {
    var def = { v: 1, lessons: {}, mansions: {} };
    try {
      var raw = localStorage.getItem(STORE_KEY);
      return raw ? Object.assign(def, JSON.parse(raw) || {}) : def;
    } catch (e) { return def; }
  }

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
    notifyParent();
  }

  function notifyParent() {
    var ls = Object.keys(state.lessons || {}).filter(function (k) { return state.lessons[k]; }).length;
    var ms = Object.keys(state.mansions || {}).filter(function (k) { return state.mansions[k]; }).length;
    var parts = [];
    if (ls) parts.push('原理 ' + ls + '/' + DATA.LESSONS.length + ' 篇');
    if (ms) parts.push('识宿 ' + ms + '/28');
    if (!parts.length) return;
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'yst-progress', app: 'tianwen', text: parts.join(' · ') }, '*');
      }
    } catch (e) {}
  }

  function getCity() {
    for (var i = 0; i < DATA.CITIES.length; i++) {
      if (DATA.CITIES[i].id === cityId) return DATA.CITIES[i];
    }
    return DATA.CITIES[0];
  }

  function fmtDateLocal(d) {
    function p(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate()) + 'T' + p(d.getHours()) + ':' + p(d.getMinutes());
  }
  function fmtDateShow(d) {
    function p(n) { return String(n).padStart(2, '0'); }
    return d.getFullYear() + '/' + p(d.getMonth() + 1) + '/' + p(d.getDate()) + ' ' + p(d.getHours()) + ':' + p(d.getMinutes());
  }

  function showView(viewId, push, restoreScroll) {
    var cur = document.querySelector('.view.active');
    if (cur && cur.id && cur.id !== viewId) scrollPos[cur.id] = getScrollTop();
    document.querySelectorAll('.view').forEach(function (el) { el.classList.toggle('active', el.id === viewId); });
    var tabName = viewId.replace('view-', '');
    document.querySelectorAll('.tab').forEach(function (t) { t.classList.toggle('active', t.getAttribute('data-tab') === tabName); });
    if (!(cur && cur.id === viewId)) applyScroll(restoreScroll ? (scrollPos[viewId] || 0) : 0);
    if (viewId === 'view-sky' && engine) setTimeout(function () { engine.resize(); }, 30);
    if (push) { try { history.pushState({ view: viewId }, ''); } catch (e) {} }
  }

  /* 高精度实时月相 SVG */
  function renderMoonPhaseSVG(phaseAngle) {
    var r = 20, cx = 24, cy = 24;
    var rad = phaseAngle * Math.PI / 180;
    var rx = Math.abs(Math.cos(rad)) * r;
    var waxing = phaseAngle < 180;
    var gibbous = phaseAngle > 90 && phaseAngle < 270;
    var sweepOuter = waxing ? 1 : 0;
    var sweepInner = gibbous ? (waxing ? 1 : 0) : (waxing ? 0 : 1);
    var litPath = 'M ' + cx + ' ' + (cy - r) +
      ' A ' + r + ' ' + r + ' 0 0 ' + sweepOuter + ' ' + cx + ' ' + (cy + r) +
      ' A ' + rx.toFixed(2) + ' ' + r + ' 0 0 ' + sweepInner + ' ' + cx + ' ' + (cy - r) + ' Z';
    return '<svg viewBox="0 0 48 48" width="44" height="44" aria-label="实时月相图">' +
      '<circle cx="24" cy="24" r="20" fill="#172236" stroke="#5a7298" stroke-width="1.2"/>' +
      '<path d="' + litPath + '" fill="#f8eac6"/>' +
    '</svg>';
  }

  function syncDrawerLayers() {
    if (!engine) return;
    var ly = engine.getLayers();
    document.querySelectorAll('#layer-row [data-layer]').forEach(function (b) {
      b.classList.toggle('on', !!ly[b.getAttribute('data-layer')]);
    });
  }

  /* ===== 生辰 / 指定时刻天象速览卡 ===== */
  function renderBirthSummary() {
    var box = $('birth-summary');
    if (!box || !latestSnap) return;
    var s = latestSnap, city = getCity(), yj = s.terms.yuejiang;
    var lonDiffMin = Math.round((city.lon - 120) * 4);
    var eotMin = Math.round(s.sun.eotMin);
    var gen = ASTRO.computeLiurenGenerals(s.tianpan, dayGan, s.tst.shichenIdx);
    var sunAltTxt = s.sunHoriz ? (s.sunHoriz.alt >= 0 ? ('地平上 ' + s.sunHoriz.alt.toFixed(0) + '°') : ('地平下 ' + Math.abs(s.sunHoriz.alt).toFixed(0) + '°')) : '';
    box.innerHTML =
      '<div class="bcell"><small>' + city.name + '地方真太阳时</small><strong>' + s.tst.str + ' · ' + s.tst.shichenZhi + '时</strong><span>经度' + (lonDiffMin >= 0 ? '+' : '') + lonDiffMin + '分 · 均时差' + (eotMin >= 0 ? '+' : '') + eotMin + '分</span></div>' +
      '<div class="bcell"><small>节气与八字月令</small><strong>' + s.terms.current.name + ' · ' + s.terms.yuejianZhi + '月</strong><span>' + s.terms.yuejianLabel + '</span></div>' +
      '<div class="bcell"><small>中气与六壬月将</small><strong>' + yj.name + '（' + yj.zhi + '宫）</strong><span>太阳过' + yj.zhong + '入' + yj.ci + '之次</span></div>' +
      '<div class="bcell"><small>昼夜贵人与顺逆（' + dayGan + '日）</small><strong>' + (gen.isDay ? '昼占·昼贵' : '夜占·夜贵') + gen.guirenZhi + ' · ' + (gen.clockwise ? '顺布' : '逆布') + '</strong><span>太阳' + sunAltTxt + '，贵落' + gen.guirenDiZhi + '宫</span></div>' +
      '<div class="bcell"><small>实时月相与岁星</small><strong>' + s.moon.phaseName.split('（')[0] + ' · 亮' + Math.round(s.moon.illum * 100) + '%</strong><span>岁星木星在「' + s.jupCi.zhi + '宫·' + s.jupCi.ci + '」</span></div>';
  }

  /* ===== 渲染六大专题专属交互滑块 + 可点击一键演示导览卡 ===== */
  function renderTopicDock() {
    var dock = $('topic-dock');
    if (!dock || !latestSnap) return;
    var s = latestSnap;
    var yj = s.terms.yuejiang;
    var city = getCity();
    var d = new Date(simMs);
    var playBtnHtml = '<button type="button" class="play-btn' + (playing ? ' running' : '') + '" data-toggle-play="1">' + (playing ? '暂停演示' : '动态演示') + '</button>';

    if (activeTopic === 'liuren') {
      var hrVal = d.getHours() * 60 + d.getMinutes();
      var gen = ASTRO.computeLiurenGenerals(s.tianpan, dayGan, s.tst.shichenIdx);
      dock.innerHTML =
        '<div class="dock-head"><h2>专题一：大六壬 3D 天盘转动与「月将加占时」</h2>' +
          '<div class="dock-acts">' + playBtnHtml +
            '<button type="button" class="chip" data-jump="winter">冬至·大吉丑</button>' +
            '<button type="button" class="chip" data-jump="vernal">春分·河魁戌</button>' +
            '<button type="button" class="chip" data-jump="summer">夏至·小吉未</button>' +
            '<button type="button" class="chip" data-jump="autumn">秋分·天罡辰</button>' +
          '</div>' +
        '</div>' +
        '<div class="slider-box">' +
          '<div class="slider-top"><span>拖动 24 小时：看外金环(天盘)绕内青环(地盘)顺转</span><b>' + city.name + ' ' + s.tst.str + ' · ' + yj.zhi + '加' + s.tst.shichenZhi + ' · ' + (gen.isDay ? '昼占' : '夜占') + '</b></div>' +
          '<input type="range" class="tw-range" id="topic-slider" data-slider="daymin" min="0" max="1439" value="' + hrVal + '">' +
        '</div>' +
        '<div class="guide-list">' +
          '<button type="button" class="guide-item" data-demo="lr-ray"><b>1. 顺金色射线认「月将」：</b><span>太阳黄经 ' + s.sun.lon.toFixed(1) + '°，落在黄道「' + yj.ci + '·' + yj.zhi + '宫」，故当令月将取<b>「' + yj.name + '(' + yj.zhi + ')」</b>（过' + yj.zhong + '换将）。</span><em class="demo-pill">点我演示：聚焦过宫月将 ›</em></button>' +
          '<button type="button" class="guide-item cyan" data-demo="lr-earth"><b>2. 看外金环(天盘)绕内青环(地盘)顺转：</b><span>拖动滑块看外圈「天盘' + yj.zhi + '」始终紧扣内圈「地盘' + s.tst.shichenZhi + '时」，此刻属<b>' + (gen.isDay ? '昼占(卯~申)' : '夜占(酉~寅)') + '</b>。</span><em class="demo-pill">点我演示：拉近看双环转动 ›</em></button>' +
          '<button type="button" class="guide-item jade" data-demo="lr-plate"><b>3. 昼夜贵人与十二天将顺逆：</b><span>以' + dayGan + '日为例，用<b>' + (gen.isDay ? '昼贵' : '夜贵') + gen.guirenZhi + '</b>落在地盘<b>' + gen.guirenDiZhi + '</b>宫，故十二天将<b>' + (gen.clockwise ? '顺行' : '逆行') + '</b>排布！</span><em class="demo-pill">点我对照：看完整天地盘与天将 ›</em></button>' +
        '</div>';
      return;
    }

    if (activeTopic === 'horizon') {
      var hrValH = d.getHours() * 60 + d.getMinutes();
      var sAlt = s.sunHoriz ? s.sunHoriz.alt : 0;
      var sAz = s.sunHoriz ? s.sunHoriz.az : 180;
      var st = ASTRO.computeDaySunStats(d, city.lat, city.lon);
      dock.innerHTML =
        '<div class="dock-head"><h2>专题二：站在' + city.name + '地面抬头仰望天穹（第一人称实景）</h2>' +
          '<div class="dock-acts">' + playBtnHtml +
            '<button type="button" class="chip" data-set-hour="6">日出·卯</button>' +
            '<button type="button" class="chip" data-set-hour="13">正午·午</button>' +
            '<button type="button" class="chip" data-set-hour="19">日落·酉</button>' +
            '<button type="button" class="chip" data-set-hour="23">深夜看斗·子</button>' +
          '</div>' +
        '</div>' +
        '<div class="sun-stats">' +
          '<div class="sstat"><small>今日日出</small><b>' + st.sunriseStr + '</b></div>' +
          '<div class="sstat"><small>正午仰角</small><b>' + st.maxAlt.toFixed(1) + '°</b></div>' +
          '<div class="sstat"><small>今日日落</small><b>' + st.sunsetStr + '</b></div>' +
          '<div class="sstat"><small>白昼时长</small><b>' + st.daylightHours.toFixed(1) + ' 小时</b></div>' +
        '</div>' +
        '<div class="slider-box">' +
          '<div class="slider-top"><span>拖动看 24 小时太阳东升南中西落与北斗旋转</span><b>' + city.name + ' ' + s.tst.str + '(' + s.tst.shichenZhi + '时) · 太阳仰角 ' + sAlt.toFixed(0) + '°</b></div>' +
          '<input type="range" class="tw-range" id="topic-slider" data-slider="daymin" min="0" max="1439" value="' + hrValH + '">' +
        '</div>' +
        '<div class="guide-list">' +
          '<button type="button" class="guide-item" data-demo="hz-sun"><b>1. 抬头看太阳弧线定十二时辰：</b><span>金色大弧线是今天太阳走过的天穹轨迹！此刻太阳方位 ' + sAz.toFixed(0) + '°、仰角 ' + sAlt.toFixed(0) + '°（' + (sAlt >= 0 ? '地平线上·昼占' : '地平线下·夜占') + '）。</span><em class="demo-pill">点我演示：朝正南看太阳弧线 ›</em></button>' +
          '<button type="button" class="guide-item cyan" data-demo="hz-north"><b>2. 转身朝正北看北极星与北斗：</b><span>正北仰角 ' + city.lat.toFixed(1) + '° 处即终年不动的「北极星」，北斗七星整夜围绕它逆时针旋转！</span><em class="demo-pill">点我演示：转身朝北看北斗旋转 ›</em></button>' +
          '<button type="button" class="guide-item jade" data-demo="hz-solstice"><b>3. 一眼看懂冬夏昼长冷暖差别：</b><span>点此一键在夏至正午（白昼 ~14.2h / 仰角 82°）与冬至正午（白昼 ~10.1h / 仰角 35°）间往返对比！</span><em class="demo-pill">点我演示：夏至 ⇄ 冬至太阳高度 ›</em></button>' +
        '</div>';
      return;
    }

    if (activeTopic === 'season') {
      var dayOfYear = Math.floor((d - new Date(d.getFullYear(), 0, 1)) / 86400000);
      dock.innerHTML =
        '<div class="dock-head"><h2>专题三：黄赤交角 23°26′ 与四季节气成因</h2>' +
          '<div class="dock-acts">' + playBtnHtml +
            '<button type="button" class="chip" data-jump="vernal">春分 0°</button>' +
            '<button type="button" class="chip" data-jump="summer">夏至 +23.4°</button>' +
            '<button type="button" class="chip" data-jump="autumn">秋分 180°</button>' +
            '<button type="button" class="chip" data-jump="winter">冬至 -23.4°</button>' +
          '</div>' +
        '</div>' +
        '<div class="slider-box">' +
          '<div class="slider-top"><span>拖动看全年 365 天（观察地球红金太阳直射点在南北回归线之间上下移动）</span><b>' + s.terms.current.name + ' · 太阳赤纬 ' + (s.sun.dec >= 0 ? '+' : '') + s.sun.dec.toFixed(1) + '°</b></div>' +
          '<input type="range" class="tw-range" id="topic-slider" data-slider="doy" min="0" max="364" value="' + Math.max(0, Math.min(364, dayOfYear)) + '">' +
        '</div>' +
        '<div class="guide-list">' +
          '<button type="button" class="guide-item" data-demo="sea-angle"><b>1. 看清 23°26′ 黄赤交角：</b><span>金盘(黄道公转)与青盘(赤道自转)斜交 <b>23°26′</b>，交线指春秋分，这就是四季与五行旺衰的根源。</span><em class="demo-pill">点我演示：侧视看清交角扇面 ›</em></button>' +
          '<button type="button" class="guide-item cyan" data-demo="sea-solstice"><b>2. 紧盯地球红金直射点：</b><span>夏至爬到北回归线（北极极昼），冬至滑到南回归线（一阳复生）。点此一键切换夏至/冬至对比！</span><em class="demo-pill">点我演示：夏至 ⇄ 冬至极昼极夜 ›</em></button>' +
          '<button type="button" class="guide-item jade" data-demo="sea-year"><b>3. 节气与干支月令联动：</b><span>此刻太阳黄经 ' + s.sun.lon.toFixed(1) + '°（' + s.terms.current.name + '，' + s.terms.yuejianLabel + '），距「' + s.terms.next.name + '」' + s.terms.daysToNextTerm.toFixed(1) + '天。</span><em class="demo-pill">点我演示：全年 365 天动态公转 ›</em></button>' +
        '</div>';
      return;
    }

    if (activeTopic === 'moon') {
      var ageVal = Math.round(s.moon.ageDays * 10);
      dock.innerHTML =
        '<div class="dock-head"><h2>专题四：月相盈亏 · 5°白道与日月食 · 潮汐</h2>' +
          '<div class="dock-acts">' + playBtnHtml +
            '<button type="button" class="chip" data-jump="newmoon">初一·朔</button>' +
            '<button type="button" class="chip" data-jump="firstq">初八·上弦</button>' +
            '<button type="button" class="chip" data-jump="fullmoon">十五·望</button>' +
            '<button type="button" class="chip" data-eclipse="lunar">演示月全食</button>' +
            '<button type="button" class="chip" data-eclipse="solar">演示日全食</button>' +
          '</div>' +
        '</div>' +
        '<div class="slider-box">' +
          '<div class="slider-top"><span>拖动看完整 29.5 天朔望月周期（对照金色太阳光来向与右上角月相盘）</span><b>' + s.moon.phaseName + ' · 亮 ' + Math.round(s.moon.illum * 100) + '% · 潮汐 ' + s.moon.tideIndex + '</b></div>' +
          '<input type="range" class="tw-range" id="topic-slider" data-slider="moonage" min="0" max="295" value="' + Math.max(0, Math.min(295, ageVal)) + '">' +
        '</div>' +
        '<div class="leap-vis">' +
          '<div class="leap-row"><span>回归年 365.24天</span><div class="leap-bar"><i style="width:100%;background:linear-gradient(90deg,#eab955,#ffd97d)"></i></div></div>' +
          '<div class="leap-row"><span>12朔望月 354.37天</span><div class="leap-bar"><i style="width:97%;background:linear-gradient(90deg,#52cef0,#9ee9ff)"></i></div></div>' +
          '<div class="leap-note"><b>闰月原理：</b>12 个阴历月比阳历一年短 10.87 天，3 年攒出 1 个多月，故古人把「不含中气之月」置为闰月（19 年 7 闰），让农历牢牢锁住四季！</div>' +
        '</div>' +
        '<div class="guide-list">' +
          '<button type="button" class="guide-item" data-demo="moon-cycle"><b>1. 看懂真实月相盈亏：</b><span>顺着金色「太阳光来向」看月球，始终一半向阳。初一背光为朔、十五全亮为望，与右上角实时月相严格对应。</span><em class="demo-pill">点我演示：29.5 天月相推演 ›</em></button>' +
          '<button type="button" class="guide-item cyan" data-demo="moon-eclipse"><b>2. 5.14°白道与罗睺计都：</b><span>白道斜交黄道 5.14°，仅当朔望落在红蓝两交点并撞入地球暗影锥时，才发生日月食！</span><em class="demo-pill">点我演示：聚焦地球暗影锥与交点 ›</em></button>' +
          '<button type="button" class="guide-item jade" data-demo="moon-tide"><b>3. 海洋引潮力隆起：</b><span>地球外圈蓝网随月球方向拉伸，此刻<b>「' + s.moon.tideLabel + '」</b>，地月距 ' + (s.moon.distKm / 10000).toFixed(2) + ' 万公里。</span><em class="demo-pill">点我演示：近距离看潮汐隆起 ›</em></button>' +
        '</div>';
      return;
    }

    if (activeTopic === 'stars') {
      var mVal = d.getMonth();
      dock.innerHTML =
        '<div class="dock-head"><h2>专题五：二十八星宿四象与北斗定月建</h2>' +
          '<div class="dock-acts">' + playBtnHtml +
            ['east', 'north', 'west', 'south', 'all'].map(function (q) {
              var nm = { east: '只看青龙', north: '只看玄武', west: '只看白虎', south: '只看朱雀', all: '全天28宿' }[q];
              return '<button type="button" class="chip' + (starQuadFilter === q ? ' active' : '') + '" data-star-quad="' + q + '">' + nm + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="slider-box">' +
          '<div class="slider-top"><span>切换月份看四季星空流转（单选一象最清晰，镜头自动正对所选七宿）</span><b>' + (mVal + 1) + '月 · ' + s.terms.yuejianLabel + '</b></div>' +
          '<input type="range" class="tw-range" id="topic-slider" data-slider="month" min="0" max="11" value="' + mVal + '">' +
        '</div>' +
        '<div class="guide-list">' +
          '<button type="button" class="guide-item" data-demo="star-nextq"><b>1. 按四象分批认星不乱：</b><span>每次只点亮 7 宿连线，点击画面任意星宿标签还能飞镜出详讲！</span><em class="demo-pill">点我演示：轮换下一四象七宿 ›</em></button>' +
          '<button type="button" class="guide-item cyan" data-demo="star-dipper"><b>2. 抬头找「北斗七星」：</b><span>亮金大勺就是北斗，黄昏斗柄指东为春、指寅建寅，即十二月建来源。</span><em class="demo-pill">点我演示：镜头飞向北斗七星 ›</em></button>' +
          '<button type="button" class="guide-item jade" data-demo="star-atlas"><b>3. 二十八星宿四象图鉴：</b><span>按青龙/玄武/白虎/朱雀系统浏览每宿距星、天文典故与易学六壬归宫。</span><em class="demo-pill">点我前往：二十八宿四象精学 ›</em></button>' +
        '</div>';
      return;
    }

    /* 专题六：太阳系五纬 */
    var yrOffset = Math.max(0, Math.min(144, (d.getFullYear() - 2020) * 12 + d.getMonth()));
    var pTags = s.planets.map(function (pl) {
      var ci = ASTRO.YUEJIANG[Math.floor(ASTRO.norm360(pl.geoLon) / 30) % 12];
      return pl.cn + '·' + pl.name + '在' + ci.zhi + '宫' + (pl.retrograde ? '(逆行)' : '');
    }).join(' ｜ ');
    dock.innerHTML =
      '<div class="dock-head"><h2>专题六：太阳系七政五纬 · 木星岁星与太岁</h2>' +
        '<div class="dock-acts">' + playBtnHtml +
          '<button type="button" class="chip" data-speed-play="15552000">12年岁星快演</button>' +
        '</div>' +
      '</div>' +
      '<div class="slider-box">' +
        '<div class="slider-top"><span>拖动跨越 12 年（2020–2032），看地球飞转 12 圈 vs 木星走 1 圈</span><b>' + d.getFullYear() + '年' + (d.getMonth() + 1) + '月 · 岁星木星在「' + s.jupCi.zhi + '宫·' + s.jupCi.ci + '」</b></div>' +
        '<input type="range" class="tw-range" id="topic-slider" data-slider="year12" min="0" max="144" value="' + yrOffset + '">' +
      '</div>' +
      '<div class="guide-list">' +
        '<button type="button" class="guide-item" data-demo="sol-jup"><b>1. 地支 12 年与木星岁星：</b><span>青环地球每转满 1 圈（1年），金环<b>木星(岁星)</b>刚好前进黄道 1 宫（11.86年一周）！</span><em class="demo-pill">点我演示：12 年岁星运转快演 ›</em></button>' +
        '<button type="button" class="guide-item cyan" data-demo="sol-saturn"><b>2. 土星镇星与三元九运：</b><span>土星携光环 29.5 年一周，每 20 年与木星合相一次，即三元九运「二十年一运」周期！</span><em class="demo-pill">点我演示：飞镜特写土星光环 ›</em></button>' +
        '<button type="button" class="guide-item jade" data-demo="sol-top"><b>3. 此刻五纬所入宫位：</b><span>' + pTags + '。点画面任意行星标签都能近距漫游！</span><em class="demo-pill">点我演示：俯视太阳系七政全景 ›</em></button>' +
      '</div>';
  }

  /* ===== 同步全部实时数据与 3D 场景 ===== */
  function syncSimulation(updateInput) {
    var city = getCity();
    var d = new Date(simMs);
    latestSnap = ASTRO.computeSnapshot(d, city.lon, DATA.MANSIONS, city.lat);
    if (engine) engine.applySnapshot(latestSnap, city);

    if (updateInput) {
      var inp = $('dt-input');
      if (inp) inp.value = fmtDateLocal(d);
    }

    var s = latestSnap, yj = s.terms.yuejiang;
    var hud = $('hud-tl');
    if (hud) {
      hud.innerHTML =
        '<div><b>' + fmtDateShow(d) + '</b></div>' +
        '<div>' + s.terms.current.name + ' · 黄经 <b>' + s.sun.lon.toFixed(1) + '°</b></div>' +
        '<div class="hud-sub">月将:' + yj.name + '(' + yj.zhi + ') · ' + city.name + s.tst.shichenZhi + '时</div>';
    }
    var hm = $('hud-moon');
    if (hm) {
      hm.innerHTML = renderMoonPhaseSVG(s.moon.phaseAngle) +
        '<strong>' + s.moon.phaseName.split('（')[0] + '</strong>' +
        '<span>亮' + Math.round(s.moon.illum * 100) + '% · ' + s.moon.ageDays.toFixed(1) + '天</span>';
    }

    renderBirthSummary();
    renderTopicDock();
    if ($('view-liuren').classList.contains('active')) renderLiurenView();
  }

  /* ===== 视图二：大六壬实时天地盘 + 昼夜贵人 + 十二天将顺逆演示 ===== */
  function renderLiurenView() {
    if (!latestSnap) return;
    var s = latestSnap, yj = s.terms.yuejiang, shichen = s.tst.shichenZhi;
    var gen = ASTRO.computeLiurenGenerals(s.tianpan, dayGan, s.tst.shichenIdx);
    var cells = [
      { z: '巳', x: 20,  y: 20  }, { z: '午', x: 105, y: 20  }, { z: '未', x: 190, y: 20  }, { z: '申', x: 275, y: 20  },
      { z: '辰', x: 20,  y: 105 },                                                          { z: '酉', x: 275, y: 105 },
      { z: '卯', x: 20,  y: 190 },                                                          { z: '戌', x: 275, y: 190 },
      { z: '寅', x: 20,  y: 275 }, { z: '丑', x: 105, y: 275 }, { z: '子', x: 190, y: 275 }, { z: '亥', x: 275, y: 275 }
    ];
    var boxes = cells.map(function (c) {
      var tian = s.tianpan[c.z], isSun = c.z === shichen, gObj = gen.mapByDi[c.z];
      var isGui = c.z === gen.guirenDiZhi;
      var fill = isSun ? 'rgba(234,185,85,0.24)' : (isGui ? 'rgba(82,206,240,0.18)' : '#132038');
      var stroke = isSun ? '#eab955' : (isGui ? '#52cef0' : 'rgba(130,178,238,0.3)');
      return '<rect x="' + c.x + '" y="' + c.y + '" width="80" height="80" rx="8" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + ((isSun || isGui) ? 2.2 : 1.2) + '"/>' +
        '<text x="' + (c.x + 9) + '" y="' + (c.y + 18) + '" fill="#8ea6c8" font-size="10.5">地:' + c.z + '</text>' +
        '<text x="' + (c.x + 71) + '" y="' + (c.y + 18) + '" text-anchor="end" fill="' + (isGui ? '#52cef0' : '#f0cb72') + '" font-size="11.5" font-weight="700">' + gObj.short + '</text>' +
        '<text x="' + (c.x + 40) + '" y="' + (c.y + 52) + '" text-anchor="middle" fill="' + (isSun ? '#ffe59e' : '#eef4ff') + '" font-size="24" font-weight="700">' + tian + '</text>' +
        (isSun ? '<text x="' + (c.x + 40) + '" y="' + (c.y + 72) + '" text-anchor="middle" fill="#eab955" font-size="10">月将加占时</text>' :
         (isGui ? '<text x="' + (c.x + 40) + '" y="' + (c.y + 72) + '" text-anchor="middle" fill="#52cef0" font-size="10">' + (gen.isDay ? '昼贵' : '夜贵') + '·' + (gen.clockwise ? '顺布' : '逆布') + '</text>' : ''));
    }).join('');
    var svg = '<svg class="lr-svg" viewBox="0 0 375 375" role="img" aria-label="大六壬实时天地盘与十二天将">' + boxes +
      '<rect x="108" y="108" width="159" height="159" rx="10" fill="#0a1322" stroke="rgba(234,185,85,0.28)"/>' +
      '<text x="187" y="138" text-anchor="middle" fill="#eab955" font-size="14" font-weight="700">实时天文天地盘</text>' +
      '<text x="187" y="164" text-anchor="middle" fill="#eef4ff" font-size="13">月将：' + yj.name + '（' + yj.zhi + '）</text>' +
      '<text x="187" y="186" text-anchor="middle" fill="#52cef0" font-size="13">占时：' + shichen + '时（' + s.tst.str + '）</text>' +
      '<text x="187" y="210" text-anchor="middle" fill="#48d6a8" font-size="12">' + dayGan + '日' + (gen.isDay ? '昼贵' : '夜贵') + '：' + gen.guirenZhi + '临' + gen.guirenDiZhi + '</text>' +
      '<text x="187" y="230" text-anchor="middle" fill="#f0cb72" font-size="11.5">十二天将：' + (gen.clockwise ? '阳宫顺时针排布' : '阴宫逆时针排布') + '</text>' +
      '<text x="187" y="250" text-anchor="middle" fill="#9db2d1" font-size="11">' + s.terms.current.name + ' · 太阳黄经 ' + s.sun.lon.toFixed(1) + '°</text>' +
    '</svg>';
    var ganBtns = ASTRO.GAN_LIST.map(function (g) {
      return '<button type="button" class="gan-btn' + (g === dayGan ? ' active' : '') + '" data-day-gan="' + g + '">' + g + '</button>';
    }).join('');
    var rows = ASTRO.YUEJIANG.map(function (item) {
      return '<tr class="' + (item.zhi === yj.zhi ? 'cur-row' : '') + '"><td>' + item.zhong + '后</td><td><b>' + item.name + '(' + item.zhi + ')</b></td><td>' + item.ci + '</td><td>' + item.xiu + '</td></tr>';
    }).join('');
    $('liuren-panel').innerHTML = '<div class="lr-grid">' +
      '<div class="lr-card">' +
        '<div class="gan-bar"><span>切换日干看贵人顺逆：</span>' + ganBtns + '</div>' +
        svg +
        '<div class="lr-note"><b>1. 月将加占时原理：</b>此刻太阳行至<b>' + s.terms.current.name + '</b>（黄道<b>' + yj.ci + '·' + yj.zhi + '宫</b>），故月将取<b>' + yj.name + '（' + yj.zhi + '）</b>。' + getCity().name + '真太阳时 <b>' + s.tst.str + '（' + shichen + '时）</b>，将天盘<b>' + yj.zhi + '</b>对准地盘<b>' + shichen + '</b>位，其余十一宫顺转即成！</div>' +
        '<div class="lr-note" style="border-left-color:var(--cyan)"><b>2. 昼夜贵人与天将顺逆原理：</b>此刻' + shichen + '时属<b>' + (gen.isDay ? '昼占（卯~申，太阳在地平线上）' : '夜占（酉~寅，太阳在地平线下）') + '</b>，按「甲戊庚牛羊…」口诀，' + dayGan + '日取<b>' + (gen.isDay ? '昼贵' : '夜贵') + '「' + gen.guirenZhi + '」</b>；天盘「' + gen.guirenZhi + '」此刻落在地盘<b>「' + gen.guirenDiZhi + '」</b>宫（属' + (gen.clockwise ? '亥子丑寅卯辰阳升之半' : '巳午未申酉戌阴降之半') + '），故十二天将（贵腾朱六勾青空明白常玄阴）<b>' + (gen.clockwise ? '顺时针' : '逆时针') + '</b>排布！</div>' +
      '</div>' +
      '<div class="lr-card"><h3 style="margin:0 0 6px;color:var(--gold);font-size:15.5px">十二中气换月将总表（高亮为当前）</h3>' +
        '<table class="lr-table"><thead><tr><th>换将中气</th><th>月将</th><th>十二次</th><th>古配星宿</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '</div>' +
    '</div>';
  }

  /* 用每宿真实 J2000 恒星坐标实时绘制发光星官连线缩略 SVG（零外图，一眼认星形！） */
  function renderMansionMiniSVG(m) {
    var col = DATA.QUADRANTS[m.quad] ? DATA.QUADRANTS[m.quad].color : '#52cef0';
    var ras = m.stars.map(function (st) { return st[0]; });
    var decs = m.stars.map(function (st) { return st[1]; });
    /* 处理跨 0°/360° 的星宿（如室/壁） */
    if (Math.max.apply(null, ras) - Math.min.apply(null, ras) > 180) {
      ras = ras.map(function (r) { return r > 180 ? r - 360 : r; });
    }
    var minR = Math.min.apply(null, ras), maxR = Math.max.apply(null, ras);
    var minD = Math.min.apply(null, decs), maxD = Math.max.apply(null, decs);
    var spanR = Math.max(4, maxR - minR), spanD = Math.max(4, maxD - minD);
    var pts = ras.map(function (r, idx) {
      /* 仰望星空赤经自东向西递增，左右反转更贴合抬头实视 */
      var x = 70 - ((r - minR) / spanR) * 58;
      var y = 44 - ((decs[idx] - minD) / spanD) * 34;
      return [x, y];
    });
    var lines = m.lines.map(function (p) {
      var a = pts[p[0]], b = pts[p[1]];
      if (!a || !b) return '';
      return '<line x1="' + a[0].toFixed(1) + '" y1="' + a[1].toFixed(1) + '" x2="' + b[0].toFixed(1) + '" y2="' + b[1].toFixed(1) + '" stroke="' + col + '" stroke-width="1.3" stroke-opacity="0.72"/>';
    }).join('');
    var dots = pts.map(function (pt, idx) {
      var r = idx === 0 ? 2.8 : 1.9;
      return '<circle cx="' + pt[0].toFixed(1) + '" cy="' + pt[1].toFixed(1) + '" r="' + r + '" fill="' + (idx === 0 ? '#ffe59e' : '#eef5ff') + '"/>';
    }).join('');
    return '<svg class="mcard-sky" viewBox="0 0 82 54" aria-label="' + m.name + '宿星官连线图">' + lines + dots + '</svg>';
  }

  /* ===== 视图三：二十八星宿四象图鉴（含真实星官连线缩略图 + 宫位快查） ===== */
  function renderMansionsView() {
    document.querySelectorAll('#quad-seg .seg-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-quad') === activeQuad); });
    var q = DATA.QUADRANTS[activeQuad];
    var kw = (xiuQuery || '').trim();
    var list = kw
      ? DATA.MANSIONS.filter(function (m) {
          return (m.name + m.full + m.zhi + m.ci + m.star + m.yixue).indexOf(kw) >= 0;
        })
      : DATA.MANSIONS.filter(function (m) { return m.quad === activeQuad; });
    $('quad-banner').innerHTML = kw
      ? ('<strong style="color:var(--gold)">全天 28 宿搜索「' + kw + '」</strong>共找到 ' + list.length + ' 宿（清空搜索框恢复按四象浏览）')
      : ('<strong style="color:' + q.color + '">' + q.name + '（' + q.season + '）</strong>' + q.desc);
    $('mansions-grid').innerHTML = list.map(function (m) {
      var known = !!(state.mansions && state.mansions[m.id]);
      return '<div class="mcard">' +
        '<div class="mcard-head">' +
          '<div><h3 style="margin:0 0 4px">' + m.name + '宿 · ' + m.full + '</h3><span class="mcard-tag">' + m.zhi + '宫 · ' + m.ci + ' · ' + m.du + '°</span></div>' +
          renderMansionMiniSVG(m) +
        '</div>' +
        '<p><b>距星实测：</b>' + m.star + '（RA ' + m.ra.toFixed(1) + '° / Dec ' + m.dec.toFixed(1) + '°）</p>' +
        '<p><b>观测天时：</b>' + m.season + '</p>' +
        '<p><b>天文典故：</b>' + m.meaning + '</p>' +
        '<p><b>易学与六壬：</b>' + m.yixue + '</p>' +
        '<div class="btn-row">' +
          '<button type="button" class="act-btn pri" data-focus-xiu="' + m.id + '">在 3D 中聚焦</button>' +
          '<button type="button" class="act-btn' + (known ? ' ok' : '') + '" data-toggle-xiu="' + m.id + '">' + (known ? '已识（撤销）' : '标为已识') + '</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  /* ===== 视图四：易学天文 7 大原理精讲（纯讲原理，每篇一键直连 3D 演示，零做题） ===== */
  function renderLoreView() {
    var lsCnt = Object.keys(state.lessons || {}).filter(function (k) { return state.lessons[k]; }).length;
    $('lore-prog').textContent = '已手动标注已悟 ' + lsCnt + '/' + DATA.LESSONS.length + ' 篇 · 点任意一篇「在 3D 中看演示」直接切回模型验证理解';
    $('lore-stage').innerHTML = DATA.LESSONS.map(function (l) {
      var ok = !!(state.lessons && state.lessons[l.id]);
      return '<article class="lesson-card">' +
        '<div class="mcard-top"><span class="mcard-tag">' + l.tag + '</span>' +
          '<div class="btn-row" style="margin:0">' +
            '<button type="button" class="act-btn pri" data-open-lesson-topic="' + (l.topic || 'liuren') + '">在 3D 中看演示</button>' +
            '<button type="button" class="act-btn' + (ok ? ' ok' : '') + '" data-toggle-lesson="' + l.id + '">' + (ok ? '已悟（撤销）' : '标为已悟') + '</button>' +
          '</div>' +
        '</div>' +
        '<h3>' + l.title + '</h3>' +
        '<p style="margin:0;font-size:13.5px;color:var(--cyan)">' + l.summary + '</p>' +
        '<ul class="lesson-ul">' + l.points.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ul>' +
      '</article>';
    }).join('');
  }

  function showPinPop(info) {
    var pop = $('pin-pop');
    if (!pop || !info) return;
    $('pin-pop-title').textContent = info.title || '';
    $('pin-pop-body').textContent = info.body || '';
    $('pin-pop-yixue').textContent = info.yixue ? ('易学原理：' + info.yixue) : '';
    pop.hidden = false;
  }
  function hidePinPop() {
    var pop = $('pin-pop');
    if (pop) pop.hidden = true;
  }

  function runGuidedDemo(code) {
    if (!engine) return;
    if (code === 'lr-ray') {
      setPlaying(false);
      engine.flyToBody('liuren_ray');
      showPinPop({ title: '顺金色射线认「当令月将」', body: '太阳光线正穿过黄道发光的 30° 扇区，所在宫位即为当令月将。点击上方「冬至/春分/夏至/秋分」可看射线精准换宫！', yixue: '大六壬「中气换月将」，一切以太阳过宫实景为准。' });
    } else if (code === 'lr-earth') {
      engine.flyToBody('earth');
      speedSecPerSec = 7200;
      setPlaying(true);
      showPinPop({ title: '观察外圈天盘绕内圈地盘顺转', body: '已自动拉近双盘并开启 2 时/秒演示！盯着发光外金环（天盘）相对固定内青环（地盘）一格格顺时针转动！', yixue: '外环「月将」始终紧扣内环「占时」，一眼看穿天地盘是怎么转出来的。' });
    } else if (code === 'lr-plate') {
      setPlaying(false);
      renderLiurenView();
      showView('view-liuren', true);
    } else if (code === 'hz-sun') {
      setPlaying(false);
      var d = new Date(simMs);
      d.setHours(13, 0, 0, 0);
      simMs = d.getTime();
      syncSimulation(true);
      engine.flyToBody('south');
      showPinPop({ title: '朝正南看今日太阳轨迹弧线', body: '已把时间调至午时正午并转向正南！金色大弧线就是今天太阳东升、南中、西落的完整天穹轨迹。', yixue: '日出正东为卯、正南最高为午、日落正西为酉，这就是十二时辰的天穹实景。' });
    } else if (code === 'hz-north') {
      var d2 = new Date(simMs);
      d2.setHours(22, 30, 0, 0);
      simMs = d2.getTime();
      syncSimulation(true);
      engine.flyToBody('north');
      speedSecPerSec = 7200;
      setPlaying(true);
      showPinPop({ title: '朝正北看北极星与北斗七星旋转', body: '已切至夜晚并转向正北！正前方不动的光点是北极星，金色的北斗七星正围绕它逆时针旋转！', yixue: '「北辰居其所而众星拱之」，随月份变化黄昏斗柄指向十二方位，定出十二月建。' });
    } else if (code === 'hz-solstice') {
      setPlaying(false);
      var isSummer = latestSnap && latestSnap.sun.dec > 0;
      var targetDate = ASTRO.findNextSolarLon(new Date(simMs), isSummer ? 270 : 90);
      targetDate.setHours(13, 0, 0, 0);
      simMs = targetDate.getTime();
      syncSimulation(true);
      engine.flyToBody('south');
      showPinPop({
        title: isSummer ? '冬至正午：太阳低悬南天' : '夏至正午：太阳高挂天顶',
        body: isSummer ? '看金色太阳弧线大幅贴近南方地平线，阳光斜射、白昼最短！' : '看金色太阳弧线几乎冲到头顶正中，阳光直射、白昼最长！',
        yixue: '再次点击本卡即可在夏至与冬至正午之间往返对比！'
      });
    } else if (code === 'sea-angle') {
      setPlaying(false);
      engine.flyToBody('obliquity');
      showPinPop({ title: '侧视 23°26′ 黄赤交角扇面', body: '水平金盘是地球公转的黄道面，倾斜青盘是自转赤道面，中间金色弧扇正是 23°26′ 交角！', yixue: '无此倾角则无春夏秋冬，亦无五行四季旺相休囚死。' });
    } else if (code === 'sea-solstice') {
      setPlaying(false);
      var isNorth = latestSnap && latestSnap.sun.dec > 0;
      simMs = ASTRO.findNextSolarLon(new Date(simMs), isNorth ? 270 : 90).getTime();
      syncSimulation(true);
      engine.flyToBody('subsolar');
      showPinPop({
        title: isNorth ? '冬至（直射南回归线 -23.4°）' : '夏至（直射北回归线 +23.4°）',
        body: isNorth ? '红金直射点滑到南回归线，北极彻底陷入黑夜极夜，此时阴极而一阳复生！' : '红金直射点爬到北回归线，北极全天沐浴阳光出现极昼，此时阳极而一阴初生！',
        yixue: '再次点击本卡即可在夏至与冬至之间一键往返对比！'
      });
    } else if (code === 'sea-year') {
      engine.flyToBody('reset');
      speedSecPerSec = 1296000;
      setPlaying(true);
      showPinPop({ title: '全年 365 天公转演示中', body: '已开启 15 天/秒推进，盯着地球表面的红金直射点，看它在南北回归线之间优雅起伏！', yixue: '八字交「节」换月令，六壬过「中气」换月将。' });
    } else if (code === 'moon-cycle') {
      simMs = ASTRO.findNextMoonPhase(new Date(simMs), 180).getTime();
      syncSimulation(true);
      engine.flyToBody('reset');
      speedSecPerSec = 86400;
      setPlaying(true);
      showPinPop({ title: '朔望月相 29.5 天推演中', body: '已从十五满月起步以 1 天/秒播放，对照右上角地球视角月相盘与 3D 月球受光面，一眼秒懂盈亏！', yixue: '易学纳甲以月相盈亏配八卦，农历初一为朔、十五为望。' });
    } else if (code === 'moon-eclipse') {
      setPlaying(false);
      engine.flyToBody('umbra');
      showPinPop({ title: '聚焦地球暗影锥与罗睺/计都', body: '背向太阳一侧的深色圆锥就是地球暗影（本影锥）。只有满月恰好落在罗睺/计都交点并钻进影锥，才会发生月食！', yixue: '七政四余称罗睺计都为「蚀神」，看清 5.14° 白道倾角就彻底明白了。' });
    } else if (code === 'moon-tide') {
      setPlaying(false);
      engine.flyToBody('earth');
      showPinPop({ title: '地球海洋引潮力隆起', body: '外圈浅蓝椭球网实时指向月球，向月与背月两面海水同时隆起；初一/十五日月同线叠加成大潮。', yixue: '中医与养生重「月圆月缺与人体气血潮汐同频」。' });
    } else if (code === 'star-nextq') {
      var order = ['east', 'north', 'west', 'south', 'all'];
      starQuadFilter = order[(order.indexOf(starQuadFilter) + 1) % order.length];
      engine.setStarQuadFilter(starQuadFilter);
      renderTopicDock();
    } else if (code === 'star-dipper') {
      setPlaying(false);
      engine.flyToBody('dipper');
      showPinPop({ title: '北天极 · 北斗七星', body: '已把镜头转向北天极亮金大勺（天枢→摇光）！随月份推进，黄昏斗柄旋转指向十二方位。', yixue: '立春斗柄指寅称「正月建寅」，正是十二月建的实测天文来源。' });
    } else if (code === 'star-atlas') {
      setPlaying(false);
      renderMansionsView();
      showView('view-mansions', true);
    } else if (code === 'sol-jup') {
      engine.flyToBody('reset');
      speedSecPerSec = 15552000;
      setPlaying(true);
      showPinPop({ title: '12 年岁星木星快演中', body: '盯着青色地球轨道与金色木星轨道：地球每呼啸转满 1 圈，木星刚好稳步走完黄道 1 宫！', yixue: '11.86 年≈12 年一周，正是十二地支纪年与太岁之本。' });
    } else if (code === 'sol-saturn') {
      setPlaying(false);
      engine.flyToBody('saturn');
      showPinPop({ title: '镇星土星 · 29.5 年周期', body: '已飞镜至土星身旁！可单指拖动 360° 欣赏卡西尼环缝。土星每年镇守一宿（28宿），每 20 年与木星合相一次。', yixue: '土木 20 年一合，即风水三元九运「二十年一运」的天文节拍！' });
    } else if (code === 'sol-top') {
      setPlaying(false);
      engine.flyToBody('top');
      showPinPop({ title: '太阳系七政俯视全景', body: '以上帝视角纵览太阳、内行星（水金地火）与外行星（木土）同向公转；也可右键或双指自由平移漫游全宇宙！', yixue: '太阳为君，五纬为臣，地球为观象原点。' });
    }
  }

  function updateStageNavLabels() {
    var nav = document.querySelector('.stage-nav');
    if (!nav) return;
    if (activeTopic === 'horizon') {
      nav.innerHTML =
        '<button type="button" class="snav" data-fly="south">朝南看日</button>' +
        '<button type="button" class="snav" data-fly="north">朝北看斗</button>' +
        '<button type="button" class="snav" data-fly="moon">追踪月亮</button>' +
        '<button type="button" class="snav" data-fly="top">仰望天顶</button>' +
        '<button type="button" class="snav" data-fly="reset">复位视角</button>';
    } else {
      nav.innerHTML =
        '<button type="button" class="snav" data-fly="earth">聚焦地球</button>' +
        '<button type="button" class="snav" data-fly="sun">聚焦太阳</button>' +
        '<button type="button" class="snav" data-fly="moon">聚焦月球</button>' +
        '<button type="button" class="snav" data-fly="top">俯视全景</button>' +
        '<button type="button" class="snav" data-fly="reset">复位视角</button>';
    }
  }

  function switchTopic(topic) {
    activeTopic = topic;
    hidePinPop();
    document.querySelectorAll('#topic-nav .tbtn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-topic') === topic); });
    if (topic === 'liuren') speedSecPerSec = 7200;
    else if (topic === 'horizon') speedSecPerSec = 7200;
    else if (topic === 'season') speedSecPerSec = 1296000;
    else if (topic === 'moon') speedSecPerSec = 86400;
    else if (topic === 'stars') speedSecPerSec = 1296000;
    else if (topic === 'solar') speedSecPerSec = 15552000;
    updateStageNavLabels();
    if (engine) {
      engine.setTopic(topic, latestSnap);
      if (topic === 'stars') engine.setStarQuadFilter(starQuadFilter);
      syncDrawerLayers();
    }
    syncSimulation(false);
    if (topic === 'liuren' && engine && latestSnap) engine.frameLiurenCamera(latestSnap.sun.lon);
  }

  function setPlaying(on) {
    playing = !!on;
    var bp = $('btn-3d-play');
    if (bp) { bp.classList.toggle('on', playing); bp.textContent = playing ? '停' : '播'; }
    renderTopicDock();
    if (!playing) {
      var inp = $('dt-input');
      if (inp) inp.value = fmtDateLocal(new Date(simMs));
    }
  }

  function loopSim(ts) {
    if (playing) {
      if (lastTickTs) {
        var dtSec = Math.min(0.1, (ts - lastTickTs) / 1000);
        simMs += dtSec * speedSecPerSec * 1000;
        syncSimulation(false);
      }
      lastTickTs = ts;
    } else { lastTickTs = 0; }
    requestAnimationFrame(loopSim);
  }

  function toggleDrawer(id, btnId, otherId, otherBtnId) {
    var dr = $(id), other = $(otherId);
    var open = dr.hidden;
    if (open && other && !other.hidden) {
      other.hidden = true;
      var ob = $(otherBtnId);
      if (ob) { ob.classList.remove('on'); ob.setAttribute('aria-expanded', 'false'); }
    }
    dr.hidden = !open;
    var b = $(btnId);
    if (b) { b.classList.toggle('on', open); b.setAttribute('aria-expanded', open ? 'true' : 'false'); }
  }

  function applyBirthInput() {
    var inp = $('dt-input');
    if (!inp || !inp.value) return;
    var parsed = new Date(inp.value);
    if (!isNaN(parsed.getTime())) {
      setPlaying(false);
      simMs = parsed.getTime();
      syncSimulation(false);
      if (activeTopic === 'liuren' && engine && latestSnap) engine.frameLiurenCamera(latestSnap.sun.lon);
    }
  }

  function bindEvents() {
    $('city-select').addEventListener('change', function () { cityId = this.value; syncSimulation(false); });
    $('btn-birth').addEventListener('click', function () { toggleDrawer('birth-drawer', 'btn-birth', 'ctrl-drawer', 'btn-drawer'); });
    $('btn-drawer').addEventListener('click', function () { toggleDrawer('ctrl-drawer', 'btn-drawer', 'birth-drawer', 'btn-birth'); });
    $('btn-apply-birth').addEventListener('click', applyBirthInput);
    $('btn-now').addEventListener('click', function () { setPlaying(false); simMs = Date.now(); syncSimulation(true); });
    $('dt-input').addEventListener('change', applyBirthInput);
    $('btn-3d-play').addEventListener('click', function () { setPlaying(!playing); });
    $('btn-3d-in').addEventListener('click', function () { if (engine) engine.zoomBy(0.8); });
    $('btn-3d-out').addEventListener('click', function () { if (engine) engine.zoomBy(1.25); });
    $('pin-pop-close').addEventListener('click', hidePinPop);
    var xs = $('xiu-search');
    if (xs) xs.addEventListener('input', function () { xiuQuery = this.value; renderMansionsView(); });
    $('btn-3d-pan').addEventListener('click', function () {
      var on = !this.classList.contains('on');
      this.classList.toggle('on', on);
      if (engine && engine.setSinglePan) engine.setSinglePan(on);
      var h = $('stage-hint');
      if (h) h.textContent = on ? '已切单指移动（再点「移」恢复单指旋转）' : '单指旋转 · 双指移动/缩放 · 双击复位';
    });
    $('btn-3d-full').addEventListener('click', function () {
      var sw = $('stage-wrap');
      if (!sw) return;
      var on = !sw.classList.contains('fullscreen');
      sw.classList.toggle('fullscreen', on);
      this.classList.toggle('on', on);
      this.textContent = on ? '退' : '全';
      if (engine) setTimeout(function () { engine.resize(); }, 30);
    });

    /* 键盘全方位漫游快捷键（WASD / 方向键旋转、Q/E 缩放、R 复位、Esc 退全屏） */
    document.addEventListener('keydown', function (e) {
      var tag = e.target && e.target.tagName;
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA') return;
      if (e.key === 'Escape') {
        var sw = $('stage-wrap');
        if (sw && sw.classList.contains('fullscreen')) {
          sw.classList.remove('fullscreen');
          var bf = $('btn-3d-full');
          if (bf) { bf.classList.remove('on'); bf.textContent = '全'; }
          if (engine) setTimeout(function () { engine.resize(); }, 30);
        }
        hidePinPop();
        return;
      }
      if (!engine || !$('view-sky').classList.contains('active')) return;
      var k = e.key.toLowerCase();
      if (k === 'a' || e.key === 'ArrowLeft') engine.nudgeCamera(-0.18, 0, 0);
      else if (k === 'd' || e.key === 'ArrowRight') engine.nudgeCamera(0.18, 0, 0);
      else if (k === 'w' || e.key === 'ArrowUp') engine.nudgeCamera(0, 0.14, 0);
      else if (k === 's' || e.key === 'ArrowDown') engine.nudgeCamera(0, -0.14, 0);
      else if (k === 'q') engine.nudgeCamera(0, 0, 0.85);
      else if (k === 'e') engine.nudgeCamera(0, 0, 1.18);
      else if (k === 'r') { hidePinPop(); engine.flyToBody('reset'); }
    });

    /* 专题专属交互滑块实时拖动 */
    document.addEventListener('input', function (e) {
      if (!e.target || e.target.id !== 'topic-slider') return;
      setPlaying(false);
      var kind = e.target.getAttribute('data-slider');
      var val = parseInt(e.target.value, 10) || 0;
      var d = new Date(simMs);
      if (kind === 'daymin') {
        d.setHours(Math.floor(val / 60), val % 60, 0, 0);
        simMs = d.getTime();
      } else if (kind === 'doy') {
        var jan1 = new Date(d.getFullYear(), 0, 1, d.getHours(), d.getMinutes());
        simMs = jan1.getTime() + val * 86400000;
      } else if (kind === 'moonage') {
        var curAge = latestSnap ? latestSnap.moon.ageDays : 0;
        simMs = simMs + (val / 10 - curAge) * 86400000;
      } else if (kind === 'month') {
        d.setMonth(val);
        simMs = d.getTime();
      } else if (kind === 'year12') {
        var yr = 2020 + Math.floor(val / 12), mo = val % 12;
        simMs = new Date(yr, mo, 15, 12, 0).getTime();
      }
      var city = getCity();
      latestSnap = ASTRO.computeSnapshot(new Date(simMs), city.lon, DATA.MANSIONS, city.lat);
      if (engine) engine.applySnapshot(latestSnap, city);
      var s = latestSnap, yj = s.terms.yuejiang;
      $('hud-tl').innerHTML = '<div><b>' + fmtDateShow(new Date(simMs)) + '</b></div><div>' + s.terms.current.name + ' · 黄经 <b>' + s.sun.lon.toFixed(1) + '°</b></div><div class="hud-sub">月将:' + yj.name + '(' + yj.zhi + ') · ' + city.name + s.tst.shichenZhi + '时</div>';
      $('hud-moon').innerHTML = renderMoonPhaseSVG(s.moon.phaseAngle) + '<strong>' + s.moon.phaseName.split('（')[0] + '</strong><span>亮' + Math.round(s.moon.illum * 100) + '% · ' + s.moon.ageDays.toFixed(1) + '天</span>';
      renderBirthSummary();
      var topB = document.querySelector('#topic-dock .slider-top b');
      if (topB) {
        if (kind === 'daymin') {
          if (activeTopic === 'horizon') topB.textContent = city.name + ' ' + s.tst.str + '(' + s.tst.shichenZhi + '时) · 太阳仰角 ' + (s.sunHoriz ? s.sunHoriz.alt.toFixed(0) : 0) + '°';
          else {
            var gNow = ASTRO.computeLiurenGenerals(s.tianpan, dayGan, s.tst.shichenIdx);
            topB.textContent = city.name + s.tst.str + ' · ' + yj.zhi + '加' + s.tst.shichenZhi + ' · ' + (gNow.isDay ? '昼占' : '夜占');
          }
        } else if (kind === 'doy') topB.textContent = s.terms.current.name + ' · 太阳赤纬 ' + (s.sun.dec >= 0 ? '+' : '') + s.sun.dec.toFixed(1) + '°';
        else if (kind === 'moonage') topB.textContent = s.moon.phaseName + ' · 亮 ' + Math.round(s.moon.illum * 100) + '% · 潮汐 ' + s.moon.tideIndex;
        else if (kind === 'month') topB.textContent = (new Date(simMs).getMonth() + 1) + '月 · ' + s.terms.yuejianLabel;
        else if (kind === 'year12') topB.textContent = new Date(simMs).getFullYear() + '年' + (new Date(simMs).getMonth() + 1) + '月 · 岁星木星在「' + s.jupCi.zhi + '宫·' + s.jupCi.ci + '」';
      }
    });
    document.addEventListener('change', function (e) {
      if (e.target && e.target.id === 'topic-slider') syncSimulation(true);
    });

    document.addEventListener('click', function (e) {
      var tp = e.target.closest ? e.target.closest('[data-topic]') : null;
      if (tp) { switchTopic(tp.getAttribute('data-topic')); return; }

      if (e.target.closest && e.target.closest('[data-toggle-play]')) { setPlaying(!playing); return; }

      var spl = e.target.closest ? e.target.closest('[data-speed-play]') : null;
      if (spl) { speedSecPerSec = parseInt(spl.getAttribute('data-speed-play'), 10) || 15552000; setPlaying(true); return; }

      var sp = e.target.closest ? e.target.closest('#speed-row [data-speed]') : null;
      if (sp) {
        speedSecPerSec = parseInt(sp.getAttribute('data-speed'), 10) || 86400;
        document.querySelectorAll('#speed-row .chip').forEach(function (b) { b.classList.toggle('active', b === sp); });
        return;
      }

      var fl = e.target.closest ? e.target.closest('[data-fly]') : null;
      if (fl && engine) {
        var fk = fl.getAttribute('data-fly');
        if (fk === 'reset') hidePinPop();
        engine.flyToBody(fk);
        return;
      }

      var dm = e.target.closest ? e.target.closest('[data-demo]') : null;
      if (dm) { runGuidedDemo(dm.getAttribute('data-demo')); return; }

      var sh = e.target.closest ? e.target.closest('[data-set-hour]') : null;
      if (sh) {
        setPlaying(false);
        var hr = parseInt(sh.getAttribute('data-set-hour'), 10) || 12;
        var dd = new Date(simMs);
        dd.setHours(hr, 0, 0, 0);
        simMs = dd.getTime();
        syncSimulation(true);
        if (activeTopic === 'horizon' && engine) {
          engine.flyToBody(hr === 23 ? 'north' : 'sun');
        }
        return;
      }

      var pre = e.target.closest ? e.target.closest('[data-preset]') : null;
      if (pre) {
        setPlaying(false);
        var pk = pre.getAttribute('data-preset'), yr = new Date().getFullYear();
        if (pk === 'lichun') simMs = ASTRO.findNextSolarLon(new Date(yr, 0, 15), 315).getTime();
        else if (pk === 'summer-noon') {
          var sd = ASTRO.findNextSolarLon(new Date(yr, 5, 1), 90); sd.setHours(13, 0, 0, 0); simMs = sd.getTime();
        } else if (pk === 'winter-mid') {
          var wd = ASTRO.findNextSolarLon(new Date(yr, 11, 1), 270); wd.setHours(23, 30, 0, 0); simMs = wd.getTime();
        }
        syncSimulation(true);
        if (activeTopic === 'liuren' && engine && latestSnap) engine.frameLiurenCamera(latestSnap.sun.lon);
        return;
      }

      var ec = e.target.closest ? e.target.closest('[data-eclipse]') : null;
      if (ec) {
        setPlaying(false);
        var et = ec.getAttribute('data-eclipse');
        simMs = ASTRO.findNextEclipse(new Date(simMs), et).getTime();
        syncSimulation(true);
        if (engine) engine.flyToBody(et === 'lunar' ? 'umbra' : 'reset');
        showPinPop(et === 'lunar' ? {
          title: '真实月全食（红月）实景还原',
          body: '已精准跳至下一次望日恰好撞入罗睺/计都交点的时刻！看月球钻进地球暗影锥并染成铜红血月。',
          yixue: '这直观解答了为何并非每个十五都月食：必须白道交点（罗睺/计都）与望日重合！'
        } : {
          title: '真实日全食实景还原',
          body: '已精准跳至下一次朔日（初一）月球恰好经过罗睺/计都交点、严丝合缝挡在太阳与地球之间的时刻！',
          yixue: '日、月、地三点严格共线，月球在地球上投下本影，古称「日食」。'
        });
        return;
      }

      var jp = e.target.closest ? e.target.closest('[data-jump]') : null;
      if (jp) {
        setPlaying(false);
        var j = jp.getAttribute('data-jump'), base = new Date(simMs);
        var mapLon = { vernal: 0, summer: 90, autumn: 180, winter: 270 };
        var mapMoon = { newmoon: 0, firstq: 90, fullmoon: 180, lastq: 270 };
        if (mapLon[j] !== undefined) simMs = ASTRO.findNextSolarLon(base, mapLon[j]).getTime();
        else if (mapMoon[j] !== undefined) simMs = ASTRO.findNextMoonPhase(base, mapMoon[j]).getTime();
        syncSimulation(true);
        if (activeTopic === 'liuren' && engine && latestSnap) engine.frameLiurenCamera(latestSnap.sun.lon);
        return;
      }

      var sq = e.target.closest ? e.target.closest('[data-star-quad]') : null;
      if (sq) {
        starQuadFilter = sq.getAttribute('data-star-quad');
        if (engine) engine.setStarQuadFilter(starQuadFilter);
        renderTopicDock();
        return;
      }

      var ly = e.target.closest ? e.target.closest('#layer-row [data-layer]') : null;
      if (ly && engine) {
        var k = ly.getAttribute('data-layer');
        var curL = engine.getLayers();
        var patch = {}; patch[k] = !curL[k];
        engine.setLayers(patch);
        syncDrawerLayers();
        return;
      }

      var dg = e.target.closest ? e.target.closest('[data-day-gan]') : null;
      if (dg) { dayGan = dg.getAttribute('data-day-gan'); renderLiurenView(); renderBirthSummary(); renderTopicDock(); return; }

      var qd = e.target.closest ? e.target.closest('[data-quad]') : null;
      if (qd) { activeQuad = qd.getAttribute('data-quad'); renderMansionsView(); return; }

      var fx = e.target.closest ? e.target.closest('[data-focus-xiu]') : null;
      if (fx) {
        var xid = fx.getAttribute('data-focus-xiu');
        var mObj = DATA.MANSIONS.filter(function (x) { return x.id === xid; })[0];
        if (mObj) starQuadFilter = mObj.quad;
        activeTopic = 'stars';
        document.querySelectorAll('#topic-nav .tbtn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-topic') === 'stars'); });
        updateStageNavLabels();
        showView('view-sky', true);
        if (engine) { engine.focusMansion(xid); syncDrawerLayers(); }
        renderTopicDock();
        return;
      }

      var tx = e.target.closest ? e.target.closest('[data-toggle-xiu]') : null;
      if (tx) {
        var mid = tx.getAttribute('data-toggle-xiu');
        if (state.mansions[mid]) delete state.mansions[mid]; else state.mansions[mid] = Date.now();
        saveState(); renderMansionsView(); return;
      }

      var olt = e.target.closest ? e.target.closest('[data-open-lesson-topic]') : null;
      if (olt) {
        var targetTopic = olt.getAttribute('data-open-lesson-topic') || 'liuren';
        showView('view-sky', true);
        switchTopic(targetTopic);
        return;
      }

      var tl = e.target.closest ? e.target.closest('[data-toggle-lesson]') : null;
      if (tl) {
        var lid = tl.getAttribute('data-toggle-lesson');
        if (state.lessons[lid]) delete state.lessons[lid]; else state.lessons[lid] = Date.now();
        saveState(); renderLoreView(); return;
      }
    });

    document.querySelectorAll('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var name = tab.getAttribute('data-tab');
        if (name === 'liuren') renderLiurenView();
        if (name === 'mansions') renderMansionsView();
        if (name === 'lore') renderLoreView();
        showView('view-' + name, true);
      });
    });

    window.addEventListener('popstate', function (e) {
      var st = e.state, vid = (st && st.view) ? st.view : 'view-sky';
      if (vid === 'view-liuren') renderLiurenView();
      if (vid === 'view-mansions') renderMansionsView();
      if (vid === 'view-lore') renderLoreView();
      showView(vid, false, true);
    });
  }

  function boot() {
    try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
    if (T3D && T3D.createEngine) {
      engine = T3D.createEngine($('gl-canvas'), {
        onPinSelect: showPinPop,
        onFallback: function (msg) {
          $('gl-canvas').innerHTML = '<div class="gl-fallback">' + msg + '<br>天文历算、大六壬天地盘、二十八星宿图鉴与原理精讲仍可完整使用。</div>';
        }
      });
    }
    var urlTopic = '';
    try { urlTopic = new URLSearchParams(location.search).get('topic') || ''; } catch (e) {}
    var initTopic = ['liuren', 'horizon', 'season', 'moon', 'stars', 'solar'].indexOf(urlTopic) >= 0 ? urlTopic : 'liuren';
    switchTopic(initTopic);
    syncSimulation(true);
    renderLiurenView();
    renderMansionsView();
    renderLoreView();
    bindEvents();
    notifyParent();
    try { history.replaceState({ view: 'view-sky' }, ''); } catch (e) {}
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(loopSim);
  }

  /* 立即同步启动 3D 仪（永不被 IndexedDB 挂起阻塞首屏）；guard 恢复后再静默同步学习进度 */
  boot();
  if (window.YG && window.YG.ready) {
    window.YG.ready.then(function (n) {
      if (n > 0) {
        state = loadState();
        renderMansionsView();
        renderLoreView();
        notifyParent();
      }
    });
  }
})();
