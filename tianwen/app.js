/* 易术堂 · 《浑天星象》V2 五大单焦点专题教学剧场交互控制器 */
(function () {
  'use strict';

  var ASTRO = window.TIANWEN_ASTRO;
  var DATA = window.TIANWEN_DATA;
  var T3D = window.TIANWEN_3D;
  var STORE_KEY = 'tianwen_study_v1';

  var state = loadState();
  var simMs = Date.now();
  var playing = false;
  var speedSecPerSec = 86400;
  var cityId = 'mianyang';
  var activeTopic = 'liuren'; // 'liuren' | 'season' | 'moon' | 'stars' | 'solar'
  var starQuadFilter = 'east'; // 星宿专题默认先只亮「东方青龙七宿」，绝不乱成一团！
  var activeQuad = 'east';
  var activeLoreTab = 'lessons';
  var quizSess = null;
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
    var def = { v: 1, lessons: {}, mansions: {}, quizDone: 0, quizRight: 0 };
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
    if (ls) parts.push('历法 ' + ls + '/6 篇');
    if (ms) parts.push('识宿 ' + ms + '/28');
    if (state.quizDone) parts.push('快测 ' + state.quizDone + ' 题');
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

  /* ===== 渲染五大专题专属交互滑块 + 动态教学导览卡 ===== */
  function renderTopicDock() {
    var dock = $('topic-dock');
    if (!dock || !latestSnap) return;
    var s = latestSnap;
    var yj = s.terms.yuejiang;
    var city = getCity();
    var d = new Date(simMs);
    var playBtnHtml = '<button type="button" class="play-btn' + (playing ? ' running' : '') + '" data-toggle-play="1">' + (playing ? '暂停推演' : '动态演示') + '</button>';

    if (activeTopic === 'liuren') {
      var hrVal = d.getHours() * 60 + d.getMinutes();
      dock.innerHTML =
        '<div class="dock-head"><h2>专题一：大六壬「月将加占时」宇宙实景</h2>' +
          '<div class="dock-acts">' + playBtnHtml +
            '<button type="button" class="chip" data-jump="winter">冬至·大吉丑</button>' +
            '<button type="button" class="chip" data-jump="vernal">春分·河魁戌</button>' +
            '<button type="button" class="chip" data-jump="summer">夏至·小吉未</button>' +
            '<button type="button" class="chip" data-jump="autumn">秋分·天罡辰</button>' +
          '</div>' +
        '</div>' +
        '<div class="slider-box">' +
          '<div class="slider-top"><span>拖动看 24 小时地球自转（占时变化）</span><b>' + city.name + '真太阳时 ' + s.tst.str + ' · ' + s.tst.shichenZhi + '时</b></div>' +
          '<input type="range" class="tw-range" id="topic-slider" data-slider="daymin" min="0" max="1439" value="' + hrVal + '">' +
        '</div>' +
        '<div class="guide-list">' +
          '<button type="button" class="guide-item" data-demo="lr-ray"><b>1. 顺金色射线认「月将」：</b><span>太阳黄经 ' + s.sun.lon.toFixed(1) + '°，直指「' + yj.ci + '·' + yj.zhi + '宫」，故月将取<b>「' + yj.name + '(' + yj.zhi + ')」</b>（距换' + s.terms.nextYuejiang.name + '约' + s.terms.daysToNextZhong.toFixed(1) + '天）。</span><em class="demo-pill">点我演示：聚焦过宫月将 ›</em></button>' +
          '<button type="button" class="guide-item cyan" data-demo="lr-earth"><b>2. 看地球自转定「占时」：</b><span>' + city.name + '（地球金色光钉）随自转历经卯东升→午正南→酉西落；此刻<b>「' + s.tst.shichenZhi + '时」</b>。</span><em class="demo-pill">点我演示：拉近看地球自转 ›</em></button>' +
          '<button type="button" class="guide-item jade" data-demo="lr-plate"><b>3. 秒懂「月将加临占时」：</b><span>把天盘<b>「' + yj.zhi + '」</b>对齐地盘太阳所在<b>「' + s.tst.shichenZhi + '」</b>位，便还原此刻真实天球朝向！</span><em class="demo-pill">点我对照：打开实时六壬天地盘 ›</em></button>' +
        '</div>';
      return;
    }

    if (activeTopic === 'season') {
      var dayOfYear = Math.floor((d - new Date(d.getFullYear(), 0, 1)) / 86400000);
      dock.innerHTML =
        '<div class="dock-head"><h2>专题二：黄赤交角 23°26′ 与四季节气成因</h2>' +
          '<div class="dock-acts">' + playBtnHtml +
            '<button type="button" class="chip" data-jump="vernal">春分 0°</button>' +
            '<button type="button" class="chip" data-jump="summer">夏至 +23.4°</button>' +
            '<button type="button" class="chip" data-jump="autumn">秋分 180°</button>' +
            '<button type="button" class="chip" data-jump="winter">冬至 -23.4°</button>' +
          '</div>' +
        '</div>' +
        '<div class="slider-box">' +
          '<div class="slider-top"><span>拖动看全年 365 天（观察地球红金太阳直射点上下移动）</span><b>' + s.terms.current.name + ' · 太阳赤纬 ' + (s.sun.dec >= 0 ? '+' : '') + s.sun.dec.toFixed(1) + '°</b></div>' +
          '<input type="range" class="tw-range" id="topic-slider" data-slider="doy" min="0" max="364" value="' + Math.max(0, Math.min(364, dayOfYear)) + '">' +
        '</div>' +
        '<div class="guide-list">' +
          '<button type="button" class="guide-item" data-demo="sea-angle"><b>1. 看清 23°26′ 黄赤交角：</b><span>金盘(黄道公转)与青盘(赤道自转)斜交 <b>23°26′</b>，交线指春秋分，这就是四季与五行旺衰的根源。</span><em class="demo-pill">点我演示：侧视看清交角扇面 ›</em></button>' +
          '<button type="button" class="guide-item cyan" data-demo="sea-solstice"><b>2. 紧盯地球红金直射点：</b><span>夏至爬到北回归线（北极极昼），冬至滑到南回归线（一阳复生）。点此在夏至/冬至间切换对比！</span><em class="demo-pill">点我演示：夏至 ⇄ 冬至极昼极夜 ›</em></button>' +
          '<button type="button" class="guide-item jade" data-demo="sea-year"><b>3. 节气与干支月令联动：</b><span>此刻太阳黄经 ' + s.sun.lon.toFixed(1) + '°（' + s.terms.current.name + '，' + s.terms.yuejianLabel + '），距「' + s.terms.next.name + '」' + s.terms.daysToNextTerm.toFixed(1) + '天。</span><em class="demo-pill">点我演示：全年 365 天动态公转 ›</em></button>' +
        '</div>';
      return;
    }

    if (activeTopic === 'moon') {
      var ageVal = Math.round(s.moon.ageDays * 10);
      dock.innerHTML =
        '<div class="dock-head"><h2>专题三：月相盈亏 · 5°白道与日月食 · 潮汐</h2>' +
          '<div class="dock-acts">' + playBtnHtml +
            '<button type="button" class="chip" data-jump="newmoon">初一·朔(新月)</button>' +
            '<button type="button" class="chip" data-jump="firstq">初八·上弦</button>' +
            '<button type="button" class="chip" data-jump="fullmoon">十五·望(满月)</button>' +
            '<button type="button" class="chip" data-jump="lastq">廿三·下弦</button>' +
          '</div>' +
        '</div>' +
        '<div class="slider-box">' +
          '<div class="slider-top"><span>拖动看完整 29.5 天朔望月周期</span><b>' + s.moon.phaseName + ' · 亮 ' + Math.round(s.moon.illum * 100) + '% · 潮汐 ' + s.moon.tideIndex + '</b></div>' +
          '<input type="range" class="tw-range" id="topic-slider" data-slider="moonage" min="0" max="295" value="' + Math.max(0, Math.min(295, ageVal)) + '">' +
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
        '<div class="dock-head"><h2>专题四：二十八星宿四象与北斗定月建</h2>' +
          '<div class="dock-acts">' + playBtnHtml +
            ['east', 'north', 'west', 'south', 'all'].map(function (q) {
              var nm = { east: '只看青龙', north: '只看玄武', west: '只看白虎', south: '只看朱雀', all: '全天28宿' }[q];
              return '<button type="button" class="chip' + (starQuadFilter === q ? ' active' : '') + '" data-star-quad="' + q + '">' + nm + '</button>';
            }).join('') +
          '</div>' +
        '</div>' +
        '<div class="slider-box">' +
          '<div class="slider-top"><span>切换月份看四季星空流转（单选一象最清晰）</span><b>' + (mVal + 1) + '月 · ' + s.terms.yuejianLabel + ' · 日躔' + (s.sunRealXiu ? s.sunRealXiu.name + '宿' : '—') + '</b></div>' +
          '<input type="range" class="tw-range" id="topic-slider" data-slider="month" min="0" max="11" value="' + mVal + '">' +
        '</div>' +
        '<div class="guide-list">' +
          '<button type="button" class="guide-item" data-demo="star-nextq"><b>1. 按四象分批认星不乱：</b><span>每次只点亮 7 宿连线，点击画面任意星宿标签还能飞镜出详讲！</span><em class="demo-pill">点我演示：轮换下一四象七宿 ›</em></button>' +
          '<button type="button" class="guide-item cyan" data-demo="star-dipper"><b>2. 抬头找「北斗七星」：</b><span>亮金大勺就是北斗，黄昏斗柄指东为春、指寅建寅，即十二月建来源。</span><em class="demo-pill">点我演示：镜头飞向北斗七星 ›</em></button>' +
          '<button type="button" class="guide-item jade" data-demo="star-atlas"><b>3. 岁差实测与 28 宿图鉴：</b><span>此刻日躔实星<b>「' + (s.sunRealXiu ? s.sunRealXiu.name + '宿' : '—') + '」</b>、月躔<b>「' + (s.moonRealXiu ? s.moonRealXiu.name + '宿' : '—') + '」</b>。</span><em class="demo-pill">点我前往：二十八宿四象精学 ›</em></button>' +
        '</div>';
      return;
    }

    /* 专题五：太阳系五纬 */
    var yrOffset = Math.max(0, Math.min(144, (d.getFullYear() - 2020) * 12 + d.getMonth()));
    var pTags = s.planets.map(function (pl) {
      var ci = ASTRO.YUEJIANG[Math.floor(ASTRO.norm360(pl.geoLon) / 30) % 12];
      return pl.cn + '·' + pl.name + '在' + ci.zhi + '宫' + (pl.retrograde ? '(逆行)' : '');
    }).join(' ｜ ');
    dock.innerHTML =
      '<div class="dock-head"><h2>专题五：太阳系七政五纬 · 木星岁星与太岁</h2>' +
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
        '<button type="button" class="guide-item jade" data-demo="sol-top"><b>3. 此刻五纬实测落宫：</b><span>' + pTags + '。点画面任意行星标签都能近距漫游！</span><em class="demo-pill">点我演示：俯视太阳系七政全景 ›</em></button>' +
      '</div>';
  }

  /* ===== 同步全部实时数据与 3D 场景 ===== */
  function syncSimulation(updateInput) {
    var city = getCity();
    var d = new Date(simMs);
    latestSnap = ASTRO.computeSnapshot(d, city.lon, DATA.MANSIONS);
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

    renderTopicDock();
    if ($('view-liuren').classList.contains('active')) renderLiurenView();
  }

  /* ===== 视图二：大六壬实时天地盘 ===== */
  function renderLiurenView() {
    if (!latestSnap) return;
    var s = latestSnap, yj = s.terms.yuejiang, shichen = s.tst.shichenZhi;
    var cells = [
      { z: '巳', x: 20,  y: 20  }, { z: '午', x: 105, y: 20  }, { z: '未', x: 190, y: 20  }, { z: '申', x: 275, y: 20  },
      { z: '辰', x: 20,  y: 105 },                                                          { z: '酉', x: 275, y: 105 },
      { z: '卯', x: 20,  y: 190 },                                                          { z: '戌', x: 275, y: 190 },
      { z: '寅', x: 20,  y: 275 }, { z: '丑', x: 105, y: 275 }, { z: '子', x: 190, y: 275 }, { z: '亥', x: 275, y: 275 }
    ];
    var boxes = cells.map(function (c) {
      var tian = s.tianpan[c.z], isSun = c.z === shichen;
      return '<rect x="' + c.x + '" y="' + c.y + '" width="80" height="80" rx="8" fill="' + (isSun ? 'rgba(234,185,85,0.24)' : '#132038') + '" stroke="' + (isSun ? '#eab955' : 'rgba(130,178,238,0.3)') + '" stroke-width="' + (isSun ? 2.2 : 1.2) + '"/>' +
        '<text x="' + (c.x + 12) + '" y="' + (c.y + 20) + '" fill="#8ea6c8" font-size="11">地:' + c.z + '</text>' +
        '<text x="' + (c.x + 40) + '" y="' + (c.y + 52) + '" text-anchor="middle" fill="' + (isSun ? '#ffe59e' : '#eef4ff') + '" font-size="24" font-weight="700">' + tian + '</text>' +
        (isSun ? '<text x="' + (c.x + 40) + '" y="' + (c.y + 72) + '" text-anchor="middle" fill="#eab955" font-size="10.5">月将加占时</text>' : '');
    }).join('');
    var svg = '<svg class="lr-svg" viewBox="0 0 375 375" role="img" aria-label="大六壬实时天地盘">' + boxes +
      '<rect x="108" y="108" width="159" height="159" rx="10" fill="#0a1322" stroke="rgba(234,185,85,0.28)"/>' +
      '<text x="187" y="146" text-anchor="middle" fill="#eab955" font-size="14" font-weight="700">实时天文天地盘</text>' +
      '<text x="187" y="174" text-anchor="middle" fill="#eef4ff" font-size="13">月将：' + yj.name + '（' + yj.zhi + '）</text>' +
      '<text x="187" y="198" text-anchor="middle" fill="#52cef0" font-size="13">占时：' + shichen + '时（' + s.tst.str + '）</text>' +
      '<text x="187" y="224" text-anchor="middle" fill="#9db2d1" font-size="11.5">太阳黄经 ' + s.sun.lon.toFixed(1) + '°</text>' +
      '<text x="187" y="244" text-anchor="middle" fill="#9db2d1" font-size="11">' + s.terms.current.name + ' · ' + s.terms.yuejianZhi + '建</text>' +
    '</svg>';
    var rows = ASTRO.YUEJIANG.map(function (item) {
      return '<tr class="' + (item.zhi === yj.zhi ? 'cur-row' : '') + '"><td>' + item.zhong + '后</td><td><b>' + item.name + '(' + item.zhi + ')</b></td><td>' + item.ci + '</td><td>' + item.xiu + '</td></tr>';
    }).join('');
    $('liuren-panel').innerHTML = '<div class="lr-grid">' +
      '<div class="lr-card">' + svg +
        '<div class="lr-note"><b>此刻天文实景解读：</b>当前太阳视黄经 <b>' + s.sun.lon.toFixed(2) + '°</b>，处于<b>' + s.terms.current.name + '</b>期间（回归黄道<b>' + yj.ci + '之次·' + yj.zhi + '宫</b>），故月将取<b>' + yj.name + '（' + yj.zhi + '）</b>。' + getCity().name + '真太阳时 <b>' + s.tst.str + '（' + shichen + '时）</b>，天盘<b>' + yj.zhi + '</b>加临地盘<b>' + shichen + '</b>位！</div>' +
        '<div class="lr-note" style="border-left-color:var(--cyan)"><b>岁差实测对照：</b>受 25,772 年岁差影响，此刻太阳在 J2000 现代实测恒星背景中实际位于<b>' + (s.sunRealXiu ? s.sunRealXiu.name + '宿（' + s.sunRealXiu.full + '）' : '—') + '</b>；易学六壬以回归黄道「中气」定四季阴阳，故月将精准按右表换将。</div>' +
      '</div>' +
      '<div class="lr-card"><h3 style="margin:0 0 6px;color:var(--gold);font-size:15.5px">十二中气换月将总表（高亮为当前）</h3>' +
        '<table class="lr-table"><thead><tr><th>换将中气</th><th>月将</th><th>十二次</th><th>古配星宿</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '</div>' +
    '</div>';
  }

  /* ===== 视图三：二十八星宿四象图鉴 ===== */
  function renderMansionsView() {
    document.querySelectorAll('#quad-seg .seg-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-quad') === activeQuad); });
    var q = DATA.QUADRANTS[activeQuad];
    $('quad-banner').innerHTML = '<strong style="color:' + q.color + '">' + q.name + '（' + q.season + '）</strong>' + q.desc;
    var list = DATA.MANSIONS.filter(function (m) { return m.quad === activeQuad; });
    $('mansions-grid').innerHTML = list.map(function (m) {
      var known = !!(state.mansions && state.mansions[m.id]);
      return '<div class="mcard">' +
        '<div class="mcard-top"><h3>' + m.name + '宿 · ' + m.full + '</h3><span class="mcard-tag">' + m.zhi + '宫 · ' + m.ci + ' · ' + m.du + '°</span></div>' +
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

  /* ===== 视图四：历法精讲 + 快测 ===== */
  function renderLoreView() {
    var lsCnt = Object.keys(state.lessons || {}).filter(function (k) { return state.lessons[k]; }).length;
    $('lore-prog').textContent = '历法精讲已手动标注 ' + lsCnt + '/6 篇 · 天文快测累计已练 ' + (state.quizDone || 0) + ' 题';
    document.querySelectorAll('#lore-seg .seg-btn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-lore-tab') === activeLoreTab); });
    var stage = $('lore-stage');

    if (activeLoreTab === 'lessons') {
      stage.innerHTML = DATA.LESSONS.map(function (l) {
        var ok = !!(state.lessons && state.lessons[l.id]);
        return '<article class="lesson-card">' +
          '<div class="mcard-top"><span class="mcard-tag">' + l.tag + '</span>' +
            '<button type="button" class="act-btn' + (ok ? ' ok' : '') + '" data-toggle-lesson="' + l.id + '">' + (ok ? '已悟（撤销）' : '标为已悟') + '</button>' +
          '</div>' +
          '<h3>' + l.title + '</h3>' +
          '<p style="margin:0;font-size:13.5px;color:var(--cyan)">' + l.summary + '</p>' +
          '<ul class="lesson-ul">' + l.points.map(function (p) { return '<li>' + p + '</li>'; }).join('') + '</ul>' +
        '</article>';
      }).join('');
      return;
    }

    if (!quizSess) {
      var acc = state.quizDone ? Math.round((state.quizRight / state.quizDone) * 100) + '%' : '—';
      stage.innerHTML = '<div class="lesson-card">' +
        '<p style="margin:0 0 8px;color:var(--ink-dim);font-size:13px">累计已练 <b>' + (state.quizDone || 0) + '</b> 题 · 历史正确率 <b>' + acc + '</b></p>' +
        '<h3>易学天文核心检验（12 题）</h3>' +
        '<p style="font-size:13.5px;color:var(--ink-dim)">专考黄赤交角、中气换月将、十九年七闰、朔望大潮、二十八宿岁差、北斗建月与真太阳时。</p>' +
        '<button type="button" class="act-btn pri" style="padding:8px 16px;font-size:13.5px" data-tw-quiz-start="1">开始 12 题快测</button>' +
      '</div>';
      return;
    }

    if (quizSess.idx >= quizSess.list.length) {
      stage.innerHTML = '<div class="lesson-card">' +
        '<span class="mcard-tag">本轮完成</span>' +
        '<h3>答对 ' + quizSess.right + ' / ' + quizSess.list.length + ' 题</h3>' +
        '<p style="font-size:13.5px;color:var(--ink-dim)">打通了黄道赤道、中气月将与星宿月相，再回头看大六壬和八字，一切规则都会豁然开朗！</p>' +
        '<button type="button" class="act-btn pri" style="padding:8px 16px;font-size:13.5px" data-tw-quiz-start="1">再来一轮</button>' +
      '</div>';
      return;
    }

    var item = quizSess.list[quizSess.idx], ans = quizSess.chosen !== null, letters = ['A', 'B', 'C', 'D'];
    stage.innerHTML = '<div class="lesson-card">' +
      '<span class="mcard-tag">第 ' + (quizSess.idx + 1) + ' / ' + quizSess.list.length + ' 题</span>' +
      '<h3 style="color:var(--ink)">' + item.q + '</h3>' +
      '<div class="quiz-opts">' + item.opts.map(function (o, i) {
        var cls = 'qopt';
        if (ans) { if (i === item.ans) cls += ' correct'; else if (i === quizSess.chosen) cls += ' wrong'; }
        return '<button type="button" class="' + cls + '" data-tw-ans="' + i + '"' + (ans ? ' disabled' : '') + '><b>' + letters[i] + '. </b>' + o + '</button>';
      }).join('') + '</div>' +
      (ans ? '<div class="quiz-exp"><b>' + (quizSess.chosen === item.ans ? '回答正确！' : '天文原理解析：') + '</b>' + item.exp + '</div><button type="button" class="act-btn pri" style="padding:8px 16px" data-tw-next="1">' + (quizSess.idx + 1 < quizSess.list.length ? '下一题' : '查看成绩') + '</button>' : '') +
    '</div>';
  }

  function showPinPop(info) {
    var pop = $('pin-pop');
    if (!pop || !info) return;
    $('pin-pop-title').textContent = info.title || '';
    $('pin-pop-body').textContent = info.body || '';
    $('pin-pop-yixue').textContent = info.yixue ? ('易学用法：' + info.yixue) : '';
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
      showPinPop({ title: '顺金色射线认「当令月将」', body: '太阳光线正穿过黄道发光的 30° 扇区，所在宫位即为当令月将。点击上方「冬至/春分/夏至/秋分」可看射线精准换宫！', yixue: '大六壬「中气换月将」，一切以此太阳实景为准。' });
    } else if (code === 'lr-earth') {
      engine.flyToBody('earth');
      speedSecPerSec = 7200;
      setPlaying(true);
      showPinPop({ title: '观察地球自转与「占时」', body: '已自动拉近地球并开启 2 时/秒自转演示！观察绵阳金色光钉转过向阳面（白天卯→午→酉）与背阳面（夜晚）。', yixue: '以当地真太阳时定占时，与天盘月将叠加即成天地盘。' });
    } else if (code === 'lr-plate') {
      setPlaying(false);
      renderLiurenView();
      showView('view-liuren', true);
    } else if (code === 'sea-angle') {
      setPlaying(false);
      engine.flyToBody('obliquity');
      showPinPop({ title: '侧视 23°26′ 黄赤交角扇面', body: '已切至最佳平视机位：水平金盘是地球公转的黄道面，倾斜青盘是自转赤道面，中间金色弧扇正是 23°26′ 交角！', yixue: '无此倾角则无春夏秋冬，亦无五行四季旺相休囚死。' });
    } else if (code === 'sea-solstice') {
      setPlaying(false);
      var isNorth = latestSnap && latestSnap.sun.dec > 0;
      simMs = ASTRO.findNextSolarLon(new Date(simMs), isNorth ? 270 : 90).getTime();
      syncSimulation(true);
      engine.flyToBody('subsolar');
      showPinPop({
        title: isNorth ? '已跳至冬至（直射南回归线 -23.4°）' : '已跳至夏至（直射北回归线 +23.4°）',
        body: isNorth ? '看红金直射点滑到南回归线，北极彻底陷入黑夜极夜，此时阴极而一阳复生！' : '看红金直射点爬到北回归线，北极全天沐浴阳光出现极昼，此时阳极而一阴初生！',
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

  function switchTopic(topic) {
    activeTopic = topic;
    hidePinPop();
    document.querySelectorAll('#topic-nav .tbtn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-topic') === topic); });
    /* 为不同专题匹配最舒服的默认动态推演速度 */
    if (topic === 'liuren') speedSecPerSec = 7200;
    else if (topic === 'season') speedSecPerSec = 1296000;
    else if (topic === 'moon') speedSecPerSec = 86400;
    else if (topic === 'stars') speedSecPerSec = 1296000;
    else if (topic === 'solar') speedSecPerSec = 15552000;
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

  function bindEvents() {
    $('city-select').addEventListener('change', function () { cityId = this.value; syncSimulation(false); });
    $('btn-drawer').addEventListener('click', function () {
      var dr = $('ctrl-drawer');
      var open = dr.hidden;
      dr.hidden = !open;
      this.classList.toggle('on', open);
      this.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $('btn-now').addEventListener('click', function () { setPlaying(false); simMs = Date.now(); syncSimulation(true); });
    $('dt-input').addEventListener('change', function () {
      if (!this.value) return;
      var parsed = new Date(this.value);
      if (!isNaN(parsed.getTime())) { setPlaying(false); simMs = parsed.getTime(); syncSimulation(false); }
    });
    $('btn-3d-in').addEventListener('click', function () { if (engine) engine.zoomBy(0.8); });
    $('btn-3d-out').addEventListener('click', function () { if (engine) engine.zoomBy(1.25); });
    $('pin-pop-close').addEventListener('click', hidePinPop);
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
      /* 拖动时不重建滑块 DOM 保持跟手，只刷 3D 和文字 */
      var city = getCity();
      latestSnap = ASTRO.computeSnapshot(new Date(simMs), city.lon, DATA.MANSIONS);
      if (engine) engine.applySnapshot(latestSnap, city);
      var s = latestSnap, yj = s.terms.yuejiang;
      $('hud-tl').innerHTML = '<div><b>' + fmtDateShow(new Date(simMs)) + '</b></div><div>' + s.terms.current.name + ' · 黄经 <b>' + s.sun.lon.toFixed(1) + '°</b></div><div class="hud-sub">月将:' + yj.name + '(' + yj.zhi + ') · ' + city.name + s.tst.shichenZhi + '时</div>';
      $('hud-moon').innerHTML = renderMoonPhaseSVG(s.moon.phaseAngle) + '<strong>' + s.moon.phaseName.split('（')[0] + '</strong><span>亮' + Math.round(s.moon.illum * 100) + '% · ' + s.moon.ageDays.toFixed(1) + '天</span>';
      var topB = document.querySelector('#topic-dock .slider-top b');
      if (topB) {
        if (kind === 'daymin') topB.textContent = city.name + '真太阳时 ' + s.tst.str + ' · ' + s.tst.shichenZhi + '时';
        else if (kind === 'doy') topB.textContent = s.terms.current.name + ' · 太阳赤纬 ' + (s.sun.dec >= 0 ? '+' : '') + s.sun.dec.toFixed(1) + '°';
        else if (kind === 'moonage') topB.textContent = s.moon.phaseName + ' · 亮 ' + Math.round(s.moon.illum * 100) + '% · 潮汐 ' + s.moon.tideIndex;
        else if (kind === 'month') topB.textContent = (new Date(simMs).getMonth() + 1) + '月 · ' + s.terms.yuejianLabel + ' · 日躔' + (s.sunRealXiu ? s.sunRealXiu.name + '宿' : '—');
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

      var qd = e.target.closest ? e.target.closest('[data-quad]') : null;
      if (qd) { activeQuad = qd.getAttribute('data-quad'); renderMansionsView(); return; }

      var fx = e.target.closest ? e.target.closest('[data-focus-xiu]') : null;
      if (fx) {
        var xid = fx.getAttribute('data-focus-xiu');
        var mObj = DATA.MANSIONS.filter(function (x) { return x.id === xid; })[0];
        if (mObj) starQuadFilter = mObj.quad;
        activeTopic = 'stars';
        document.querySelectorAll('#topic-nav .tbtn').forEach(function (b) { b.classList.toggle('active', b.getAttribute('data-topic') === 'stars'); });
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

      var lt = e.target.closest ? e.target.closest('[data-lore-tab]') : null;
      if (lt) { activeLoreTab = lt.getAttribute('data-lore-tab'); renderLoreView(); return; }

      var tl = e.target.closest ? e.target.closest('[data-toggle-lesson]') : null;
      if (tl) {
        var lid = tl.getAttribute('data-toggle-lesson');
        if (state.lessons[lid]) delete state.lessons[lid]; else state.lessons[lid] = Date.now();
        saveState(); renderLoreView(); return;
      }

      if (e.target.closest && e.target.closest('[data-tw-quiz-start]')) {
        quizSess = { list: DATA.QUIZ_BANK.slice(), idx: 0, chosen: null, right: 0 };
        renderLoreView(); return;
      }
      var ta = e.target.closest ? e.target.closest('[data-tw-ans]') : null;
      if (ta && quizSess && quizSess.chosen === null) {
        var pick = parseInt(ta.getAttribute('data-tw-ans'), 10);
        quizSess.chosen = pick;
        state.quizDone = (state.quizDone || 0) + 1;
        if (pick === quizSess.list[quizSess.idx].ans) { quizSess.right++; state.quizRight = (state.quizRight || 0) + 1; }
        saveState(); renderLoreView(); return;
      }
      if (e.target.closest && e.target.closest('[data-tw-next]') && quizSess) {
        quizSess.idx++; quizSess.chosen = null; renderLoreView(); return;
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
          $('gl-canvas').innerHTML = '<div class="gl-fallback">' + msg + '<br>天文历算、大六壬天地盘、二十八星宿图鉴与快测仍可完整使用。</div>';
        }
      });
    }
    var urlTopic = '';
    try { urlTopic = new URLSearchParams(location.search).get('topic') || ''; } catch (e) {}
    var initTopic = ['liuren', 'season', 'moon', 'stars', 'solar'].indexOf(urlTopic) >= 0 ? urlTopic : 'liuren';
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
