/* 易术堂 · 《浑天星象》主控交互引擎 */
(function () {
  'use strict';

  var ASTRO = window.TIANWEN_ASTRO;
  var DATA = window.TIANWEN_DATA;
  var T3D = window.TIANWEN_3D;
  var STORE_KEY = 'tianwen_study_v1';

  var state = loadState();
  var simMs = Date.now();
  var playing = false;
  var speedSecPerSec = 86400; // 默认 1 天/秒
  var cityId = 'mianyang';
  var activeQuad = 'east';
  var activeLoreTab = 'lessons';
  var quizSess = null;
  var layers = { ecliptic: true, equator: true, mansions: true, ray: true, planets: true, tide: false };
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

  /* 精确绘制实时月相圆盘 SVG (phaseAngle: 0=新月, 90=上弦右亮, 180=满月, 270=下弦左亮) */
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
      '<circle cx="24" cy="24" r="20" fill="#182235" stroke="#475b7c" stroke-width="1.2"/>' +
      '<path d="' + litPath + '" fill="#f5e6bf"/>' +
    '</svg>';
  }

  /* ===== 刷新实时天文与 3D 场景 ===== */
  function syncSimulation(updateInput) {
    var city = getCity();
    var d = new Date(simMs);
    latestSnap = ASTRO.computeSnapshot(d, city.lon, DATA.MANSIONS);
    if (engine) engine.applySnapshot(latestSnap);

    if (updateInput) {
      var inp = $('dt-input');
      if (inp) inp.value = fmtDateLocal(d);
    }

    var s = latestSnap;
    var yj = s.terms.yuejiang;
    var hud = $('hud-tl');
    if (hud) {
      hud.innerHTML =
        '<div><b>' + fmtDateShow(d) + '</b></div>' +
        '<div>节气：<b>' + s.terms.current.name + '</b> · 太阳黄经 <b>' + s.sun.lon.toFixed(1) + '°</b></div>' +
        '<div class="hud-sub">六壬月将：' + yj.name + '（' + yj.zhi + '） · ' + s.tst.shichenZhi + '时</div>' +
        '<div>' + city.name + '真太阳时 ' + s.tst.str + ' · ' + s.terms.yuejianZhi + '月建</div>';
    }

    var hm = $('hud-moon');
    if (hm) {
      hm.innerHTML = renderMoonPhaseSVG(s.moon.phaseAngle) +
        '<strong>' + s.moon.phaseName.split('（')[0] + '</strong>' +
        '<span>亮 ' + Math.round(s.moon.illum * 100) + '% · 龄 ' + s.moon.ageDays.toFixed(1) + '天</span>';
    }

    var tg = $('telemetry-grid');
    if (tg) {
      tg.innerHTML =
        '<div class="tcell"><span>当前节气 / 十二月建</span><strong>' + s.terms.current.name + ' · ' + s.terms.yuejianZhi + '建</strong><small>距「' + s.terms.next.name + '」约 ' + s.terms.daysToNextTerm.toFixed(1) + ' 天</small></div>' +
        '<div class="tcell"><span>大六壬月将（中气换将）</span><strong>' + yj.name + '（' + yj.zhi + ' · ' + yj.ci + '）</strong><small>距换「' + s.terms.nextYuejiang.name + '」约 ' + s.terms.daysToNextZhong.toFixed(1) + ' 天</small></div>' +
        '<div class="tcell"><span>月相 / 引潮力指数</span><strong>' + s.moon.phaseName.split('（')[0] + ' · ' + s.moon.tideIndex + '</strong><small>' + s.moon.tideLabel.split('（')[0] + ' · 地月 ' + (s.moon.distKm / 10000).toFixed(2) + '万km</small></div>' +
        '<div class="tcell"><span>太阳实测星宿 / 岁星木星</span><strong>日躔' + (s.sunRealXiu ? s.sunRealXiu.name + '宿' : '—') + ' · 岁星在' + s.jupCi.zhi + '</strong><small>月躔' + (s.moonRealXiu ? s.moonRealXiu.name + '宿' : '—') + ' · 均时差 ' + (s.sun.eotMin >= 0 ? '+' : '') + s.sun.eotMin.toFixed(1) + '分</small></div>';
    }

    var ps = $('planets-strip');
    if (ps) {
      ps.innerHTML = s.planets.map(function (pl) {
        var ci = ASTRO.YUEJIANG[Math.floor(ASTRO.norm360(pl.geoLon) / 30) % 12];
        return '<div class="pitem">' +
          '<b><span class="pdot" style="background:' + pl.color + '"></span>' + pl.cn + '·' + pl.name + (pl.retrograde ? '<span class="retro">逆</span>' : '') + '</b>' +
          '<small>地心黄经 ' + pl.geoLon.toFixed(1) + '° · ' + ci.zhi + '宫(' + ci.ci + ')</small>' +
        '</div>';
      }).join('');
    }

    if ($('view-liuren').classList.contains('active')) renderLiurenView();
  }

  /* ===== 视图二：大六壬天地盘天文联动 SVG ===== */
  function renderLiurenView() {
    if (!latestSnap) return;
    var s = latestSnap;
    var yj = s.terms.yuejiang;
    var zhi = ASTRO.ZHI_LIST;
    var shichen = s.tst.shichenZhi;

    /* 传统大六壬正方形十二宫地盘坐标（巳午未申在上，辰酉在左右，卯戌在左右，寅丑子亥在下） */
    var cells = [
      { z: '巳', x: 20,  y: 20  }, { z: '午', x: 105, y: 20  }, { z: '未', x: 190, y: 20  }, { z: '申', x: 275, y: 20  },
      { z: '辰', x: 20,  y: 105 },                                                          { z: '酉', x: 275, y: 105 },
      { z: '卯', x: 20,  y: 190 },                                                          { z: '戌', x: 275, y: 190 },
      { z: '寅', x: 20,  y: 275 }, { z: '丑', x: 105, y: 275 }, { z: '子', x: 190, y: 275 }, { z: '亥', x: 275, y: 275 }
    ];

    var boxes = cells.map(function (c) {
      var tian = s.tianpan[c.z];
      var isSunHere = c.z === shichen;
      var fill = isSunHere ? 'rgba(232,190,102,0.22)' : '#132038';
      var stroke = isSunHere ? '#e8be66' : 'rgba(130,175,230,0.3)';
      return '<rect x="' + c.x + '" y="' + c.y + '" width="80" height="80" rx="8" fill="' + fill + '" stroke="' + stroke + '" stroke-width="' + (isSunHere ? 2.2 : 1.2) + '"/>' +
        '<text x="' + (c.x + 12) + '" y="' + (c.y + 20) + '" fill="#8ca3c4" font-size="11">地:' + c.z + '</text>' +
        '<text x="' + (c.x + 40) + '" y="' + (c.y + 52) + '" text-anchor="middle" fill="' + (isSunHere ? '#ffe399' : '#ecf3ff') + '" font-size="24" font-weight="700">' + tian + '</text>' +
        (isSunHere ? '<text x="' + (c.x + 40) + '" y="' + (c.y + 72) + '" text-anchor="middle" fill="#e8be66" font-size="10.5">月将加占时</text>' : '');
    }).join('');

    var svg = '<svg class="lr-svg" viewBox="0 0 375 375" role="img" aria-label="大六壬实时天地盘">' +
      boxes +
      '<rect x="108" y="108" width="159" height="159" rx="10" fill="#0b1322" stroke="rgba(232,190,102,0.25)"/>' +
      '<text x="187" y="148" text-anchor="middle" fill="#e8be66" font-size="14" font-weight="700">实时天文天地盘</text>' +
      '<text x="187" y="176" text-anchor="middle" fill="#ecf3ff" font-size="13">月将：' + yj.name + '（' + yj.zhi + '）</text>' +
      '<text x="187" y="200" text-anchor="middle" fill="#57c7e8" font-size="13">占时：' + shichen + '时（' + s.tst.str + '）</text>' +
      '<text x="187" y="226" text-anchor="middle" fill="#9db0ce" font-size="11.5">太阳黄经 ' + s.sun.lon.toFixed(1) + '°</text>' +
      '<text x="187" y="246" text-anchor="middle" fill="#9db0ce" font-size="11">节气：' + s.terms.current.name + ' · ' + s.terms.yuejianZhi + '建</text>' +
    '</svg>';

    var rows = ASTRO.YUEJIANG.map(function (item) {
      var cur = item.zhi === yj.zhi;
      return '<tr class="' + (cur ? 'cur-row' : '') + '"><td>' + item.zhong + '后</td><td><b>' + item.name + '(' + item.zhi + ')</b></td><td>' + item.ci + '</td><td>' + item.xiu + '</td></tr>';
    }).join('');

    $('liuren-panel').innerHTML = '<div class="lr-grid">' +
      '<div class="lr-card">' + svg +
        '<div class="lr-note"><b>此刻天文实景解读：</b>当前太阳视黄经 <b>' + s.sun.lon.toFixed(2) + '°</b>，处于<b>' + s.terms.current.name + '</b>期间（传统回归黄道<b>' + yj.ci + '之次·' + yj.zhi + '宫</b>），故月将取<b>' + yj.name + '（' + yj.zhi + '）</b>。此刻' + getCity().name + '真太阳时为 <b>' + s.tst.str + '（' + shichen + '时）</b>，将天盘<b>' + yj.zhi + '</b>加临地盘<b>' + shichen + '</b>位，即还原此刻宇宙星盘对脚下地面的实时投影！</div>' +
        '<div class="lr-note" style="border-left-color:var(--cyan)"><b>岁差实测对照：</b>受 25,772 年岁差影响，此刻太阳在现代实测 J2000 恒星背景中实际位于<b>' + (s.sunRealXiu ? s.sunRealXiu.name + '宿（' + s.sunRealXiu.full + '）' : '—') + '</b>；大六壬与八字历法以回归黄道「中气/节气」定四季寒暑之气，故月将始终精准遵循中气表。</div>' +
      '</div>' +
      '<div class="lr-card"><h3 style="margin:0 0 6px;color:var(--gold);font-size:15.5px">十二中气换月将总表（高亮点为当前）</h3>' +
        '<table class="lr-table"><thead><tr><th>换将中气</th><th>月将</th><th>十二次</th><th>古配星宿</th></tr></thead><tbody>' + rows + '</tbody></table>' +
      '</div>' +
    '</div>';
  }

  /* ===== 视图三：二十八星宿图鉴 ===== */
  function renderMansionsView() {
    document.querySelectorAll('#quad-seg .seg-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-quad') === activeQuad);
    });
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
          '<button type="button" class="act-btn pri" data-focus-xiu="' + m.id + '">在 3D 星球定位</button>' +
          '<button type="button" class="act-btn' + (known ? ' ok' : '') + '" data-toggle-xiu="' + m.id + '">' + (known ? '已识（撤销）' : '标为已识') + '</button>' +
        '</div>' +
      '</div>';
    }).join('');
  }

  /* ===== 视图四：历法精讲 + 快测 ===== */
  function renderLoreView() {
    var lsCnt = Object.keys(state.lessons || {}).filter(function (k) { return state.lessons[k]; }).length;
    $('lore-prog').textContent = '历法精讲已手动标注 ' + lsCnt + '/6 篇 · 天文快测累计已练 ' + (state.quizDone || 0) + ' 题';
    document.querySelectorAll('#lore-seg .seg-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-lore-tab') === activeLoreTab);
    });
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

    /* 快测 */
    if (!quizSess) {
      var acc = state.quizDone ? Math.round((state.quizRight / state.quizDone) * 100) + '%' : '—';
      stage.innerHTML = '<div class="lesson-card">' +
        '<p style="margin:0 0 8px;color:var(--ink-dim);font-size:13px">累计已练 <b>' + (state.quizDone || 0) + '</b> 题 · 历史正确率 <b>' + acc + '</b></p>' +
        '<h3>易学天文核心检验（12 题）</h3>' +
        '<p style="font-size:13.5px;color:var(--ink-dim)">涵盖黄赤交角、中气换月将、十九年七闰、朔望大潮、二十八宿岁差、北斗建月与真太阳时，每题即时给天文原理解析。</p>' +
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

    var item = quizSess.list[quizSess.idx];
    var ans = quizSess.chosen !== null;
    var letters = ['A', 'B', 'C', 'D'];
    stage.innerHTML = '<div class="lesson-card">' +
      '<span class="mcard-tag">第 ' + (quizSess.idx + 1) + ' / ' + quizSess.list.length + ' 题</span>' +
      '<h3 style="color:var(--ink)">' + item.q + '</h3>' +
      '<div class="quiz-opts">' + item.opts.map(function (o, i) {
        var cls = 'qopt';
        if (ans) {
          if (i === item.ans) cls += ' correct';
          else if (i === quizSess.chosen) cls += ' wrong';
        }
        return '<button type="button" class="' + cls + '" data-tw-ans="' + i + '"' + (ans ? ' disabled' : '') + '><b>' + letters[i] + '. </b>' + o + '</button>';
      }).join('') + '</div>' +
      (ans ? '<div class="quiz-exp"><b>' + (quizSess.chosen === item.ans ? '回答正确！' : '天文原理解析：') + '</b>' + item.exp + '</div><button type="button" class="act-btn pri" style="padding:8px 16px" data-tw-next="1">' + (quizSess.idx + 1 < quizSess.list.length ? '下一题' : '查看成绩') + '</button>' : '') +
    '</div>';
  }

  /* ===== 播放推演循环 ===== */
  function loopSim(ts) {
    if (playing) {
      if (lastTickTs) {
        var dtSec = Math.min(0.1, (ts - lastTickTs) / 1000);
        simMs += dtSec * speedSecPerSec * 1000;
        syncSimulation(false);
      }
      lastTickTs = ts;
    } else {
      lastTickTs = 0;
    }
    requestAnimationFrame(loopSim);
  }

  function setPlaying(on) {
    playing = !!on;
    var btn = $('btn-play');
    if (btn) {
      btn.textContent = playing ? '暂停推演' : '播放推演';
      btn.classList.toggle('running', playing);
    }
    if (!playing) {
      var inp = $('dt-input');
      if (inp) inp.value = fmtDateLocal(new Date(simMs));
    }
  }

  function bindEvents() {
    $('city-select').addEventListener('change', function () {
      cityId = this.value;
      syncSimulation(false);
    });

    $('btn-play').addEventListener('click', function () { setPlaying(!playing); });
    $('btn-now').addEventListener('click', function () { setPlaying(false); simMs = Date.now(); syncSimulation(true); });
    $('dt-input').addEventListener('change', function () {
      if (!this.value) return;
      var parsed = new Date(this.value);
      if (!isNaN(parsed.getTime())) { setPlaying(false); simMs = parsed.getTime(); syncSimulation(false); }
    });

    $('btn-3d-in').addEventListener('click', function () { if (engine) engine.zoomBy(0.8); });
    $('btn-3d-out').addEventListener('click', function () { if (engine) engine.zoomBy(1.25); });

    document.addEventListener('click', function (e) {
      var cm = e.target.closest ? e.target.closest('[data-cam]') : null;
      if (cm) {
        var mode = cm.getAttribute('data-cam');
        document.querySelectorAll('#cam-mode-bar .seg-btn').forEach(function (b) { b.classList.toggle('active', b === cm); });
        if (mode === 'moon') { layers.tide = true; document.querySelector('[data-layer="tide"]').classList.add('on'); if (engine) engine.setLayers(layers); }
        if (engine) engine.setViewMode(mode);
        return;
      }

      var sp = e.target.closest ? e.target.closest('[data-speed]') : null;
      if (sp) {
        speedSecPerSec = parseInt(sp.getAttribute('data-speed'), 10) || 86400;
        document.querySelectorAll('#speed-row .chip').forEach(function (b) { b.classList.toggle('active', b === sp); });
        return;
      }

      var jp = e.target.closest ? e.target.closest('[data-jump]') : null;
      if (jp) {
        setPlaying(false);
        var j = jp.getAttribute('data-jump');
        var base = new Date(simMs);
        var mapLon = { vernal: 0, summer: 90, autumn: 180, winter: 270 };
        if (mapLon[j] !== undefined) simMs = ASTRO.findNextSolarLon(base, mapLon[j]).getTime();
        else if (j === 'newmoon') simMs = ASTRO.findNextMoonPhase(base, 0).getTime();
        else if (j === 'fullmoon') simMs = ASTRO.findNextMoonPhase(base, 180).getTime();
        syncSimulation(true);
        return;
      }

      var ly = e.target.closest ? e.target.closest('[data-layer]') : null;
      if (ly) {
        var k = ly.getAttribute('data-layer');
        layers[k] = !layers[k];
        ly.classList.toggle('on', !!layers[k]);
        if (engine) engine.setLayers(layers);
        return;
      }

      var qd = e.target.closest ? e.target.closest('[data-quad]') : null;
      if (qd) { activeQuad = qd.getAttribute('data-quad'); renderMansionsView(); return; }

      var fx = e.target.closest ? e.target.closest('[data-focus-xiu]') : null;
      if (fx) {
        var xid = fx.getAttribute('data-focus-xiu');
        showView('view-sky', true);
        if (engine) engine.focusMansion(xid);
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
      var st = e.state;
      var vid = (st && st.view) ? st.view : 'view-sky';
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
        onFallback: function (msg) {
          $('gl-canvas').innerHTML = '<div class="gl-fallback">' + msg + '<br>天文历算、大六壬天地盘、二十八星宿图鉴与快测仍可完整使用。</div>';
        }
      });
    }
    syncSimulation(true);
    renderLiurenView();
    renderMansionsView();
    renderLoreView();
    bindEvents();
    notifyParent();
    try { history.replaceState({ view: 'view-sky' }, ''); } catch (e) {}
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(loopSim);
  }

  if (window.YG && window.YG.ready) window.YG.ready.then(boot);
  else boot();
})();
