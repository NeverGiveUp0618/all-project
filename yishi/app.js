/* 易术堂 · 医门《识症医鉴》交互逻辑 */
(function () {
  'use strict';

  var DATA = window.YISHI_DATA;
  var VIS = window.YISHI_VISUALS;
  var STORE_KEY = 'yishi_study_v1';
  var THEME_KEY = 'yishi_theme_v1';

  var state = loadState();
  var activeRegion = 'all';
  var searchQuery = '';
  var currentDiseaseId = null;

  function $(id) { return document.getElementById(id); }

  function loadState() {
    var def = { v: 1, viewed: {}, saved: {} };
    try {
      var raw = localStorage.getItem(STORE_KEY);
      return raw ? Object.assign(def, JSON.parse(raw) || {}) : def;
    } catch (e) {
      return def;
    }
  }

  function saveState() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {}
    notifyParent();
  }

  function notifyParent() {
    var v = Object.keys(state.viewed || {}).length;
    var s = Object.keys(state.saved || {}).filter(function (k) { return state.saved[k]; }).length;
    var parts = [];
    if (v) parts.push('已识 ' + v + '/' + DATA.DISEASES.length + ' 症');
    if (s) parts.push('收藏 ' + s + ' 条');
    if (!parts.length) return;
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'yst-progress', app: 'yishi', text: parts.join(' · ') }, '*');
      }
    } catch (e) {}
  }

  function getDisease(id) {
    for (var i = 0; i < DATA.DISEASES.length; i++) {
      if (DATA.DISEASES[i].id === id) return DATA.DISEASES[i];
    }
    return DATA.DISEASES[0];
  }

  function applyTheme(t) {
    t = t === 'light' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', t);
    var lbl = $('theme-lbl');
    if (lbl) lbl.textContent = t === 'dark' ? '素纸版' : '玄青版';
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
  }

  function showView(viewId, push, extra) {
    document.querySelectorAll('.view').forEach(function (el) {
      el.classList.toggle('active', el.id === viewId);
    });
    var tabName = viewId === 'view-detail' ? 'body' : viewId.replace('view-', '');
    document.querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-tab') === tabName);
    });
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (push) {
      try { history.pushState(Object.assign({ view: viewId, diseaseId: currentDiseaseId }, extra || {}), ''); } catch (e) {}
    }
  }

  function renderDiseaseCard(d) {
    var lvl = DATA.LEVELS[d.level] || DATA.LEVELS.green;
    return '<button type="button" class="dcard" data-open-disease="' + d.id + '">' +
      '<div class="dcard-top">' +
        '<span class="lvl lvl-' + lvl.code + '">' + lvl.short + '</span>' +
        '<span class="dcard-dept">' + d.dept + '</span>' +
      '</div>' +
      '<h3 class="dcard-name">' + d.name + '</h3>' +
      '<div class="dcard-med"><span><b>西医：</b>' + (d.western || d.name) + '</span><span><b>中医：</b>' + (d.tcm || '—') + '</span></div>' +
      '<p class="dcard-sum">' + d.summary + '</p>' +
      '<div class="dcard-diff">易混：' + d.confuseWith + '</div>' +
    '</button>';
  }

  function renderBodyArea() {
    $('bodymap-wrap').innerHTML = VIS.renderBodyMapSVG(activeRegion);
    var chips = '<button type="button" class="rchip' + (activeRegion === 'all' ? ' active' : '') + '" data-region="all">全部部位</button>' +
      DATA.REGIONS.map(function (r) {
        return '<button type="button" class="rchip' + (activeRegion === r.id ? ' active' : '') + '" data-region="' + r.id + '">' + r.name + '</button>';
      }).join('');
    $('region-chips').innerHTML = chips;

    var q = searchQuery.trim().toLowerCase();
    var list = DATA.DISEASES.filter(function (d) {
      if (activeRegion !== 'all' && d.region !== activeRegion) return false;
      if (!q) return true;
      var hay = [d.name, d.western || '', d.tcm || '', d.summary, d.confuseWith, d.diffTip, d.dept].concat(d.alias || [], d.symptoms || []).join(' ').toLowerCase();
      return hay.indexOf(q) !== -1;
    });

    var regionObj = DATA.REGIONS.filter(function (r) { return r.id === activeRegion; })[0];
    $('list-title').textContent = q
      ? '搜索「' + searchQuery.trim() + '」的结果'
      : (regionObj ? regionObj.name + ' · 常见与高危病症' : '全部常见与高危病症');
    $('list-count').textContent = '共 ' + list.length + ' 种';

    $('disease-grid').innerHTML = list.length
      ? list.map(renderDiseaseCard).join('')
      : '<div class="empty-tip">未匹配到相关病症，建议换个通俗词（如「起包」「发痒」「胸闷」「右下腹」）或点上方「全部部位」。</div>';
  }

  function openDisease(id, push) {
    var d = getDisease(id);
    currentDiseaseId = d.id;
    if (!state.viewed[d.id]) {
      state.viewed[d.id] = Date.now();
      saveState();
    }
    var lvl = DATA.LEVELS[d.level] || DATA.LEVELS.green;
    var saved = !!(state.saved && state.saved[d.id]);
    var bm = $('btn-bookmark');
    bm.textContent = saved ? '已收藏' : '加入识症收藏';
    bm.classList.toggle('saved', saved);

    $('detail-content').innerHTML =
      '<div class="det-head">' +
        '<span class="lvl lvl-' + lvl.code + '">' + lvl.label + '</span>' +
      '</div>' +
      '<h1 class="det-title">' + d.name + '</h1>' +
      '<div class="med-plate">' +
        '<div><span>一般挂号科室</span><strong>' + d.dept + '</strong></div>' +
        '<div><span>西医标准病名</span><strong>' + (d.western || d.name) + '</strong></div>' +
        '<div><span>中医传统称谓</span><strong>' + (d.tcm || '—') + '</strong></div>' +
      '</div>' +
      '<div class="vis-wrap">' + VIS.renderDiseaseVisual(d.visual, d.name) + '</div>' +
      '<div class="det-block"><h3>典型症状自查</h3><ul class="det-ul">' +
        d.symptoms.map(function (s) { return '<li>' + s + '</li>'; }).join('') +
      '</ul></div>' +
      '<div class="det-block"><h3>极易混淆鉴别（别当成：' + d.confuseWith + '）</h3>' +
        '<div class="det-box diff">' + d.diffTip + '</div>' +
      '</div>' +
      '<div class="det-block"><h3>立刻转急诊 / 拨打 120 红线信号</h3>' +
        '<div class="det-box red"><strong>高危红线：</strong>' + d.redFlags + '</div>' +
      '</div>' +
      '<div class="det-block"><h3>去医院前：该做 &amp; 千万别做</h3>' +
        '<div class="do-dont">' +
          '<div class="do-card"><strong>建议这样做</strong><ul class="det-ul">' +
            d.doList.map(function (x) { return '<li>' + x + '</li>'; }).join('') +
          '</ul></div>' +
          '<div class="dont-card"><strong>千万不要这样做</strong><ul class="det-ul">' +
            d.dontList.map(function (x) { return '<li>' + x + '</li>'; }).join('') +
          '</ul></div>' +
        '</div>' +
      '</div>';

    showView('view-detail', push !== false, { diseaseId: d.id });
  }

  function renderConfuse() {
    $('confuse-grid').innerHTML = DATA.CONFUSION_PAIRS.map(function (p) {
      return '<button type="button" class="ccard" data-open-disease="' + p.id + '">' +
        '<span class="ccard-tag">' + p.tag + '</span>' +
        '<h3>' + p.title + '</h3>' +
        '<p>' + p.brief + '</p>' +
      '</button>';
    }).join('');
  }

  function renderUrgent() {
    var reds = DATA.DISEASES.filter(function (d) { return d.level === 'red'; });
    $('urgent-grid').innerHTML = reds.map(renderDiseaseCard).join('');
  }

  function renderMine() {
    var total = DATA.DISEASES.length;
    var viewed = Object.keys(state.viewed || {}).length;
    var savedIds = Object.keys(state.saved || {}).filter(function (k) { return state.saved[k]; });
    var redCount = DATA.DISEASES.filter(function (d) { return d.level === 'red'; }).length;

    $('mine-summary').innerHTML =
      '<div><b>' + viewed + '/' + total + '</b><span>已识病症</span></div>' +
      '<div><b>' + savedIds.length + '</b><span>重点收藏</span></div>' +
      '<div><b>' + redCount + '</b><span>急诊红牌</span></div>';

    $('saved-grid').innerHTML = savedIds.length
      ? savedIds.map(function (id) { return renderDiseaseCard(getDisease(id)); }).join('')
      : '<div class="empty-tip">尚未收藏病症。在任意病症详情页点右上角「加入识症收藏」即可保存。</div>';
  }

  function bindEvents() {
    $('btn-theme').addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') || 'dark';
      applyTheme(cur === 'dark' ? 'light' : 'dark');
    });

    $('search-input').addEventListener('input', function () {
      searchQuery = this.value || '';
      $('search-clear').hidden = !searchQuery;
      if (searchQuery) activeRegion = 'all';
      renderBodyArea();
    });
    $('search-clear').addEventListener('click', function () {
      searchQuery = '';
      $('search-input').value = '';
      this.hidden = true;
      renderBodyArea();
    });

    document.addEventListener('click', function (e) {
      var rz = e.target.closest ? e.target.closest('[data-region]') : null;
      if (rz) {
        var r = rz.getAttribute('data-region');
        activeRegion = (activeRegion === r && r !== 'all') ? 'all' : r;
        renderBodyArea();
        return;
      }
      var dz = e.target.closest ? e.target.closest('[data-open-disease]') : null;
      if (dz) {
        openDisease(dz.getAttribute('data-open-disease'), true);
      }
    });

    $('btn-back-list').addEventListener('click', function () {
      showView('view-body', true);
    });

    $('btn-bookmark').addEventListener('click', function () {
      if (!currentDiseaseId) return;
      state.saved[currentDiseaseId] = !state.saved[currentDiseaseId];
      if (!state.saved[currentDiseaseId]) delete state.saved[currentDiseaseId];
      saveState();
      openDisease(currentDiseaseId, false);
    });

    document.querySelectorAll('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var name = tab.getAttribute('data-tab');
        if (name === 'mine') renderMine();
        showView('view-' + name, true);
      });
    });

    window.addEventListener('popstate', function (e) {
      var st = e.state;
      if (!st || !st.view) {
        showView('view-body', false);
        return;
      }
      if (st.view === 'view-detail' && st.diseaseId) openDisease(st.diseaseId, false);
      else {
        if (st.view === 'view-mine') renderMine();
        showView(st.view, false);
      }
    });
  }

  function boot() {
    var savedTheme = 'dark';
    try { savedTheme = localStorage.getItem(THEME_KEY) || 'dark'; } catch (e) {}
    applyTheme(savedTheme);
    renderBodyArea();
    renderConfuse();
    renderUrgent();
    renderMine();
    bindEvents();
    notifyParent();
    try { history.replaceState({ view: 'view-body' }, ''); } catch (e) {}
  }

  if (window.YG && window.YG.ready) window.YG.ready.then(boot);
  else boot();
})();
