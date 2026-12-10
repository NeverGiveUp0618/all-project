/* 易术堂 · 医门《识症医鉴》交互逻辑 */
(function () {
  'use strict';

  var DATA = window.YISHI_DATA;
  var TCM = window.YISHI_TCM || { TCM_CARE: {}, TONGUE_ATLAS: [], ACUPOINTS: [], CONSTITUTIONS: {}, CONST_QUESTIONS: [] };
  var TOOLS = window.YISHI_TOOLS || { HOT_SEARCHES: [], TRIAGE_TREES: [], QUIZ_BANK: [] };
  var VIS = window.YISHI_VISUALS;
  var STORE_KEY = 'yishi_study_v1';
  var THEME_KEY = 'yishi_theme_v2';

  var state = loadState();
  var activeRegion = 'all';
  var zoneLevelFilter = 'all';
  var searchQuery = '';
  var currentDiseaseId = null;
  var prevListView = 'view-body';
  var openPkIdx = 0;
  var scrollPos = {};

  function getScrollTop() {
    return window.scrollY || window.pageYOffset || (document.documentElement && document.documentElement.scrollTop) || (document.body && document.body.scrollTop) || 0;
  }

  function viewScrollKey(viewId) {
    if (viewId === 'view-zone') return 'view-zone:' + activeRegion;
    return viewId;
  }

  function applyScroll(y) {
    try { window.scrollTo(0, y); } catch (e) {}
    if (typeof requestAnimationFrame === 'function') {
      requestAnimationFrame(function () {
        try { window.scrollTo(0, y); } catch (e) {}
      });
    }
  }

  /* 分诊树运行时状态 */
  var triageTree = null;
  var triageStack = [];

  /* 中医专区运行时状态 */
  var activeTcmTab = 'tongue';
  var constIdx = 0;
  var constScores = {};

  /* 每症独立医学图解；图片与学习记录分别管理。 */
  var ATLAS_VERSION = 'atlas-v1';

  function atlasImage(id, title, extraClass, eager) {
    var src = 'atlas/' + id + '.webp?v=' + ATLAS_VERSION;
    var size = window.YISHI_ATLAS && window.YISHI_ATLAS[id];
    var dimensions = size ? ' width="' + size[0] + '" height="' + size[1] + '"' : '';
    return '<button type="button" class="atlas-open" data-atlas-src="' + src + '" data-atlas-title="' + title + '" aria-label="放大查看：' + title + '">' +
      '<img class="atlas-image ' + (extraClass || '') + '" src="' + src + '"' + dimensions + ' alt="' + title + '医学图解：特征、位置与放大细节" loading="' + (eager ? 'eager' : 'lazy') + '" decoding="' + (eager ? 'sync' : 'async') + '">' +
      '<span class="atlas-open-hint">点开放大 · 查看细节</span></button>';
  }

  /* 快测运行时状态 */
  var quizSession = null;

  function $(id) { return document.getElementById(id); }

  function loadState() {
    var def = { v: 2, viewed: {}, saved: {}, quiz: { done: 0, right: 0, wrongIds: [] }, constitution: null };
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return def;
      var parsed = JSON.parse(raw) || {};
      var res = Object.assign(def, parsed);
      res.quiz = Object.assign({ done: 0, right: 0, wrongIds: [] }, parsed.quiz || {});
      return res;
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
    var qd = (state.quiz && state.quiz.done) || 0;
    var parts = [];
    if (v) parts.push('已识 ' + v + '/' + DATA.DISEASES.length + ' 症');
    if (qd) parts.push('快测 ' + qd + ' 题');
    else if (s) parts.push('收藏 ' + s + ' 条');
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
    t = t === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', t);
    var lbl = $('theme-lbl');
    if (lbl) lbl.textContent = t === 'dark' ? '素纸版' : '玄青版';
    try { localStorage.setItem(THEME_KEY, t); } catch (e) {}
  }

  function showView(viewId, push, extra, restoreScroll) {
    var curActive = document.querySelector('.view.active');
    if (curActive && curActive.id && curActive.id !== viewId) {
      scrollPos[viewScrollKey(curActive.id)] = getScrollTop();
    }
    document.querySelectorAll('.view').forEach(function (el) {
      el.classList.toggle('active', el.id === viewId);
    });
    var tabMap = {
      'view-body': 'body',
      'view-zone': 'body',
      'view-detail': 'body',
      'view-triage': 'body',
      'view-urgent': 'body',
      'view-tcm': 'tcm',
      'view-confuse': 'confuse',
      'view-quiz': 'quiz',
      'view-mine': 'mine'
    };
    var tabName = tabMap[viewId] || 'body';
    document.querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('active', t.getAttribute('data-tab') === tabName);
    });
    var keepSelfScroll = !!(curActive && curActive.id === viewId);
    if (!keepSelfScroll) {
      var targetY = restoreScroll ? (scrollPos[viewScrollKey(viewId)] || 0) : 0;
      applyScroll(targetY);
    }
    if (push === 'replace') {
      try { history.replaceState(Object.assign({ view: viewId, region: activeRegion, diseaseId: currentDiseaseId }, extra || {}), ''); } catch (e) {}
    } else if (push) {
      try { history.pushState(Object.assign({ view: viewId, region: activeRegion, diseaseId: currentDiseaseId, sub: true }, extra || {}), ''); } catch (e) {}
    }
  }

  function renderDiseaseCard(d) {
    var lvl = DATA.LEVELS[d.level] || DATA.LEVELS.green;
    var isKnown = !!(state.viewed && state.viewed[d.id]);
    return '<button type="button" class="dcard" data-open-disease="' + d.id + '">' +
      '<div class="dcard-top">' +
        '<span><span class="lvl lvl-' + lvl.code + '">' + (d.id === 'purpura' ? '新发紫癜：当日评估' : lvl.short) + '</span>' + (isKnown ? '<span class="dcard-known">已识</span>' : '') + '</span>' +
        '<span class="dcard-dept">' + d.dept + '</span>' +
      '</div>' +
      '<h3 class="dcard-name">' + d.name + '</h3>' +
      '<div class="dcard-med"><span><b>西医：</b>' + (d.western || d.name) + '</span><span><b>中医：</b>' + (d.tcm || '—') + '</span></div>' +
      '<p class="dcard-sum">' + d.summary + '</p>' +
      '<div class="dcard-diff">易混：' + d.confuseWith + '</div>' +
    '</button>';
  }

  /* ===== 一、首页与多词搜索 ===== */
  function renderHotChips() {
    var wrap = $('hot-chips');
    if (!wrap) return;
    wrap.innerHTML = '<span class="hot-lbl">热搜：</span>' + TOOLS.HOT_SEARCHES.map(function (w) {
      return '<button type="button" class="hchip" data-hot-q="' + w + '">' + w + '</button>';
    }).join('');
  }

  function renderBodyArea() {
    $('bodymap-wrap').innerHTML = VIS.renderBodyMapSVG(activeRegion);
    $('zone-total-count').textContent = '共 8 大分区 · ' + DATA.DISEASES.length + ' 种病症';

    var rawQ = searchQuery.trim();
    if (rawQ) {
      $('home-zones-wrap').hidden = true;
      $('search-results-wrap').hidden = false;
      var tokens = rawQ.toLowerCase().split(/\s+/).filter(Boolean);
      var matched = DATA.DISEASES.filter(function (d) {
        var tc = TCM.TCM_CARE[d.id] || {};
        var hay = [
          d.name, d.western || '', d.tcm || '', d.summary, d.confuseWith, d.diffTip, d.dept,
          tc.pattern || '', tc.acupoints || ''
        ].concat(d.alias || [], d.symptoms || []).join(' ').toLowerCase();
        return tokens.every(function (tk) { return hay.indexOf(tk) !== -1; });
      });
      $('search-title').textContent = '搜索「' + rawQ + '」';
      $('search-count').textContent = '命中 ' + matched.length + ' 种';
      $('search-grid').innerHTML = matched.length
        ? matched.map(renderDiseaseCard).join('')
        : '<div class="empty-tip">未匹配到相关病症，可减少关键词或换通俗词（如「起包」「胸闷」「右下腹」「黑便」）。</div>';
      return;
    }

    $('search-results-wrap').hidden = true;
    $('home-zones-wrap').hidden = false;

    $('zone-grid').innerHTML = DATA.REGIONS.map(function (r) {
      var items = DATA.DISEASES.filter(function (d) { return d.region === r.id; });
      var reds = items.filter(function (d) { return d.level === 'red'; }).length;
      var samples = items.slice(0, 3).map(function (d) { return d.name.replace(/（.*）/, ''); }).join(' · ');
      return '<button type="button" class="zcard" data-region="' + r.id + '">' +
        '<div class="zcard-top"><span class="zcard-name">' + r.name + '</span><span class="zcard-num">' + items.length + ' 症</span></div>' +
        '<div class="zcard-desc">' + samples + '</div>' +
        '<div class="zcard-meta">' +
          (reds ? '<span class="zcard-red">含 ' + reds + ' 项急诊红牌</span>' : '<span>日常与专科常见</span>') +
          '<span>进入 ›</span>' +
        '</div>' +
      '</button>';
    }).join('');
  }

  function openZone(regionId, push, restoreScroll) {
    var reg = DATA.REGIONS.filter(function (r) { return r.id === regionId; })[0];
    if (!reg) return;
    if (!restoreScroll) {
      var curActive = document.querySelector('.view.active');
      if (curActive && curActive.id === 'view-body') scrollPos['view-body'] = getScrollTop();
    }
    activeRegion = reg.id;
    if (!restoreScroll) zoneLevelFilter = 'all';
    prevListView = 'view-zone';
    $('zone-banner').innerHTML = '<h2>' + reg.name + '</h2><p>' + reg.desc + '</p>';
    renderZoneList();
    showView('view-zone', push !== false, { region: reg.id }, !!restoreScroll);
  }

  function renderZoneList() {
    var items = DATA.DISEASES.filter(function (d) {
      if (d.region !== activeRegion) return false;
      if (zoneLevelFilter !== 'all' && d.level !== zoneLevelFilter) return false;
      return true;
    });
    $('zone-page-count').textContent = '共 ' + items.length + ' 种';
    document.querySelectorAll('#zone-lvl-filter .rchip').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-lvl') === zoneLevelFilter);
    });
    $('zone-disease-grid').innerHTML = items.length
      ? items.map(renderDiseaseCard).join('')
      : '<div class="empty-tip">该分区暂无此紧急级别的病症，点「全部」查看本区全部病症。</div>';
  }

  /* ===== 二、病症详情页（医学图解 + 手动标已识 + 易混直跳 + 调护与来源） ===== */
  function openDisease(id, push) {
    var d = getDisease(id);
    currentDiseaseId = d.id;
    var lvl = DATA.LEVELS[d.level] || DATA.LEVELS.green;
    var known = !!(state.viewed && state.viewed[d.id]);
    var kn = $('btn-known');
    if (kn) {
      kn.textContent = known ? '已识（点此撤销）' : '标为已识';
      kn.classList.toggle('known', known);
    }
    var saved = !!(state.saved && state.saved[d.id]);
    var bm = $('btn-bookmark');
    bm.textContent = saved ? '已收藏' : '收藏';
    bm.classList.toggle('saved', saved);

    var relHtml = '';
    if (d.relatedIds && d.relatedIds.length) {
      relHtml = '<div class="rel-links">' + d.relatedIds.map(function (rid) {
        var rd = getDisease(rid);
        return '<button type="button" class="rel-pill" data-open-disease="' + rd.id + '">对照看：' + rd.name.replace(/（.*）/, '') + ' ›</button>';
      }).join('') + '</div>';
    }

    var tc = TCM.TCM_CARE[d.id];
    var tcmHtml = '';
    if (tc) {
      tcmHtml = '<div class="det-block"><h3>中医辨证与日常调护（' + (d.tcm || '中医参考') + '）</h3>' +
        '<div class="tcm-box">' +
          (tc.urgentNote ? '<div class="tcm-urgent">' + tc.urgentNote + '</div>' : '') +
          '<div class="tcm-row"><b>辨证要点：</b>' + tc.pattern + '</div>' +
          '<div class="tcm-row"><b>饮食起居：</b>' + tc.diet + '</div>' +
          '<div class="tcm-row"><b>常用穴位与调护：</b>' + tc.acupoints + '</div>' +
        '</div></div>';
    }

    var visHtml = '<div class="vis-bar"><span class="vis-mode-note">医学图解 · 特征与细节</span></div>' +
      '<div class="vis-photo-box">' + atlasImage(d.id, d.name, 'vis-photo', true) + '</div>';
    var notesHtml = (d.clinicalNotes || []).map(function (n) {
      return '<div class="det-block"><h3>' + n.title + '</h3><div class="det-box">' + n.text + '</div></div>';
    }).join('');
    var sourcesHtml = d.sources && d.sources.length
      ? '<div class="det-block"><h3>资料来源</h3><ul class="det-ul">' + d.sources.map(function (s) {
          return '<li><a class="source-link" href="' + s.url + '" target="_blank" rel="noopener noreferrer">' + s.title + '</a></li>';
        }).join('') + '</ul></div>' : '';

    $('detail-content').innerHTML =
      '<div class="det-head">' +
        '<span class="lvl lvl-' + lvl.code + '">' + (d.visitLabel || lvl.label) + '</span>' +
      '</div>' +
      '<h1 class="det-title">' + d.name + '</h1>' +
      '<div class="med-plate">' +
        '<div><span>一般挂号科室</span><strong>' + d.dept + '</strong></div>' +
        '<div><span>西医标准病名</span><strong>' + (d.western || d.name) + '</strong></div>' +
        '<div><span>中医传统称谓</span><strong>' + (d.tcm || '—') + '</strong></div>' +
      '</div>' +
      '<div class="vis-wrap">' + visHtml + '</div>' +
      notesHtml +
      '<div class="det-block"><h3>典型症状自查</h3><ul class="det-ul">' +
        d.symptoms.map(function (s) { return '<li>' + s + '</li>'; }).join('') +
      '</ul></div>' +
      '<div class="det-block"><h3>极易混淆鉴别（别当成：' + d.confuseWith + '）</h3>' +
        '<div class="det-box diff">' + d.diffTip + relHtml + '</div>' +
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
      '</div>' +
      tcmHtml + sourcesHtml;

    showView('view-detail', push !== false, { diseaseId: d.id });
  }

  /* ===== 三、交互式症状分诊树 ===== */
  function renderTriage() {
    var stage = $('triage-stage');
    var resetBtn = $('btn-triage-reset');
    if (!triageTree) {
      resetBtn.hidden = true;
      stage.innerHTML = '<div class="triage-grid">' + TOOLS.TRIAGE_TREES.map(function (t) {
        return '<button type="button" class="tcard" data-triage-start="' + t.id + '">' +
          '<strong>' + t.title + '</strong><small>' + t.desc + '</small>' +
        '</button>';
      }).join('') + '</div>';
      return;
    }

    resetBtn.hidden = false;
    var nodeId = triageStack[triageStack.length - 1];
    var node = triageTree.nodes[nodeId];
    if (node.options) {
      stage.innerHTML = '<div class="triage-panel">' +
        '<div class="triage-step">' + triageTree.title + ' · 第 ' + triageStack.length + ' 步</div>' +
        '<h3 class="triage-q">' + node.q + '</h3>' +
        '<div class="triage-opts">' + node.options.map(function (o, idx) {
          return '<button type="button" class="topt" data-triage-next="' + o.next + '" data-idx="' + idx + '">' + o.label + '</button>';
        }).join('') + '</div>' +
        (triageStack.length > 1 ? '<div class="quiz-foot"><button type="button" class="dnav-btn" data-triage-prev="1">返回上一步</button></div>' : '') +
      '</div>';
    } else {
      var cards = (node.ids || []).map(function (id) { return renderDiseaseCard(getDisease(id)); }).join('');
      stage.innerHTML = '<div class="triage-res lvl-' + (node.level || 'amber') + '">' +
          '<h3>' + node.title + '</h3><p>' + node.tip + '</p>' +
        '</div>' +
        '<div class="list-head"><h2>对应病症图谱（点击看完整鉴别与红线）</h2></div>' +
        '<div class="disease-grid">' + cards + '</div>' +
        '<div class="quiz-foot" style="margin-top:14px">' +
          '<button type="button" class="dnav-btn" data-triage-prev="1">修改上一项选择</button>' +
          '<button type="button" class="btn-primary" data-triage-reset="1">分诊其他症状</button>' +
        '</div>';
    }
  }

  /* ===== 四、16 组双列易混 PK 对照 ===== */
  function renderConfuse() {
    $('confuse-grid').innerHTML = DATA.CONFUSION_PAIRS.map(function (p, idx) {
      var expanded = openPkIdx === idx;
      var body = '';
      if (expanded && p.rows && p.rows.length) {
        body = '<div class="pk-body">' +
          '<div class="pk-cols">' +
            '<div class="pk-col-h left">' + (p.leftName || '高危/易漏方') + '</div>' +
            '<div class="pk-col-h right">' + (p.rightName || '易混淆方') + '</div>' +
          '</div>' +
          p.rows.map(function (r) {
            return '<div class="pk-row"><div class="pk-k">' + r.k + '</div>' +
              '<div class="pk-vals"><div class="pk-v">' + r.l + '</div><div class="pk-v">' + r.r + '</div></div></div>';
          }).join('') +
          '<div class="pk-actions">' +
            '<button type="button" class="rel-pill" data-open-disease="' + p.id + '">看「' + (p.leftName || p.title).replace(/（.*）/, '') + '」完整图谱 ›</button>' +
            (p.rightId ? '<button type="button" class="rel-pill" data-open-disease="' + p.rightId + '">看「' + (p.rightName || '对照症').replace(/（.*）/, '') + '」完整图谱 ›</button>' : '') +
          '</div>' +
        '</div>';
      }
      return '<div class="ccard-wrap ccard">' +
        '<button type="button" class="ccard-head" data-pk-toggle="' + idx + '">' +
          '<div><span class="ccard-tag">' + p.tag + '</span><h3>' + p.title + '</h3><p>' + p.brief + '</p></div>' +
          '<span class="ccard-chev">' + (expanded ? '收起' : '展开PK') + '</span>' +
        '</button>' +
        body +
      '</div>';
    }).join('');
  }

  /* ===== 五、中医实用速查专区（舌诊 / 穴位 / 九体质自测） ===== */
  function renderTcmView() {
    document.querySelectorAll('#tcm-seg .seg-btn').forEach(function (b) {
      b.classList.toggle('active', b.getAttribute('data-tcm-tab') === activeTcmTab);
    });
    var stage = $('tcm-stage');
    if (activeTcmTab === 'tongue') {
      stage.innerHTML = '<div class="tcm-subbar"><span>舌象图解 · 分清舌质与舌苔 · 点开放大</span></div>' +
        '<div class="tongue-grid">' + TCM.TONGUE_ATLAS.map(function (t) {
        var imgPart = atlasImage('tongue_' + t.id, t.name, 'tongue-photo', false);
        return '<div class="tcm-card atlas-card">' +
          '<div class="tcm-card-top">' +
            imgPart +
            '<div><span class="tcm-tag">' + t.tag + '</span><h3>' + t.name + '</h3><div class="tcm-meta"><div><b>舌象特征：</b>' + t.look + '</div></div></div>' +
          '</div>' +
          '<div class="tcm-meta">' +
            '<div><b>中医辨析：</b>' + t.meaning + '</div>' +
            '<div><b>日常调理：</b>' + t.advice + '</div>' +
          '</div>' +
          '<div class="tcm-warn">' + t.alert + '</div>' +
        '</div>';
      }).join('') + '</div>';
      return;
    }

    if (activeTcmTab === 'acupoint') {
      stage.innerHTML = '<a class="acu-3d-entry" href="acupoints/"><span>新 · 3D人体穴位学习</span><strong>经穴立体书 →</strong><small>413个穴名 / 穴位组 · 旋转人体 · 经络筛选 · 遮名自测</small></a><div class="acu-grid">' + TCM.ACUPOINTS.map(function (a) {
        return '<div class="tcm-card atlas-card">' +
          '<div class="tcm-card-top">' +
            atlasImage('acu_' + a.id, a.name + '定位图', 'acu-photo', false) +
            '<div><span class="tcm-tag">' + a.region + '</span><h3>' + a.name + '</h3><div class="tcm-meta"><div><b>通俗取穴：</b>' + a.locate + '</div></div></div>' +
          '</div>' +
          '<div class="tcm-meta">' +
            '<div><b>适用场景：</b>' + a.use + '</div>' +
            '<div><b>按揉手法：</b>' + a.method + '</div>' +
          '</div>' +
          '<div class="tcm-warn"><b>禁忌注意：</b>' + a.caution + '</div>' +
        '</div>';
      }).join('') + '</div>';
      return;
    }

    /* 九体质快测 */
    if (constIdx >= TCM.CONST_QUESTIONS.length) {
      var res = computeConstitution();
      state.constitution = res.mainKey;
      saveState();
      var main = TCM.CONSTITUTIONS[res.mainKey];
      var subHtml = res.subKeys.length
        ? '<div class="tcm-meta"><b>兼夹倾向：</b>' + res.subKeys.map(function (k) { return TCM.CONSTITUTIONS[k].name; }).join('、') + '</div>'
        : '';
      stage.innerHTML = '<div class="const-panel">' +
        '<div class="const-res-card">' +
          '<span class="tcm-tag">' + main.tag + '</span>' +
          '<h3 style="margin:0;font-size:19px">你的主导体质倾向：' + main.name + '</h3>' +
          subHtml +
          '<div class="tcm-meta"><div><b>典型表现：</b>' + main.desc + '</div><div><b>饮食调养：</b>' + main.diet + '</div><div><b>日常避忌：</b>' + main.avoid + '</div></div>' +
        '</div>' +
        '<button type="button" class="btn-primary" data-const-reset="1">重新自测一次</button>' +
      '</div>';
      return;
    }

    var cq = TCM.CONST_QUESTIONS[constIdx];
    var savedTip = (constIdx === 0 && state.constitution && TCM.CONSTITUTIONS[state.constitution])
      ? '<div class="tcm-warn" style="margin-bottom:12px">上次自测主导体质倾向：<b>' + TCM.CONSTITUTIONS[state.constitution].name + '</b>（可随时重测更新）</div>'
      : '';
    stage.innerHTML = savedTip + '<div class="const-panel">' +
      '<div class="const-prog">九种体质快测 · 第 ' + (constIdx + 1) + ' / ' + TCM.CONST_QUESTIONS.length + ' 题</div>' +
      '<h3 class="const-q">' + cq.q + '</h3>' +
      '<div class="const-btns">' +
        '<button type="button" class="cbtn" data-const-ans="0">很少 / 没有</button>' +
        '<button type="button" class="cbtn" data-const-ans="1">偶尔如此</button>' +
        '<button type="button" class="cbtn" data-const-ans="2">经常 / 明显</button>' +
      '</div>' +
    '</div>';
  }

  function computeConstitution() {
    var biased = Object.keys(TCM.CONSTITUTIONS).filter(function (k) { return k !== 'pinghe'; });
    var ranked = biased.map(function (k) { return { k: k, s: constScores[k] || 0 }; }).sort(function (a, b) { return b.s - a.s; });
    if (ranked[0].s < 2 && (constScores.pinghe || 0) >= 2) {
      return { mainKey: 'pinghe', subKeys: [] };
    }
    var mainKey = ranked[0].s > 0 ? ranked[0].k : 'pinghe';
    var subKeys = ranked.slice(1, 3).filter(function (x) { return x.s >= 2; }).map(function (x) { return x.k; });
    return { mainKey: mainKey, subKeys: subKeys };
  }

  /* ===== 六、识症防坑情景快测 ===== */
  function startQuiz(wrongOnly) {
    var pool = TOOLS.QUIZ_BANK.slice();
    if (wrongOnly && state.quiz.wrongIds && state.quiz.wrongIds.length) {
      pool = pool.filter(function (q) { return state.quiz.wrongIds.indexOf(q.id) !== -1; });
    }
    for (var i = pool.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    var picked = pool.slice(0, Math.min(10, pool.length));
    quizSession = { list: picked, idx: 0, chosen: null, rightCount: 0, wrongOnly: !!wrongOnly };
    renderQuizView();
  }

  function renderQuizView() {
    var stage = $('quiz-stage');
    var qs = state.quiz || { done: 0, right: 0, wrongIds: [] };
    var acc = qs.done ? Math.round((qs.right / qs.done) * 100) + '%' : '—';
    var statsHtml = '<div class="quiz-stats">' +
      '<div><b>' + qs.done + '</b><span>累计已练题</span></div>' +
      '<div><b>' + acc + '</b><span>历史正确率</span></div>' +
      '<div><b>' + (qs.wrongIds ? qs.wrongIds.length : 0) + '</b><span>待巩固错题</span></div>' +
    '</div>';

    if (!quizSession) {
      stage.innerHTML = statsHtml + '<div class="quiz-card">' +
        '<p class="quiz-scene">随机抽取 10 道家庭高危突发情景题，专练「认出致命红牌、选对挂号科室、避开要命误区」。答完每题即时解析并可直达对应病症图谱。</p>' +
        '<div class="quiz-foot">' +
          '<button type="button" class="btn-primary" data-quiz-start="normal">开始 10 题防坑快测</button>' +
          (qs.wrongIds && qs.wrongIds.length ? '<button type="button" class="dnav-btn" data-quiz-start="wrong">专练错题（' + qs.wrongIds.length + ' 题）</button>' : '') +
        '</div>' +
      '</div>';
      return;
    }

    if (quizSession.idx >= quizSession.list.length) {
      stage.innerHTML = statsHtml + '<div class="quiz-card">' +
        '<div class="triage-step">本轮演练完成</div>' +
        '<h3 class="triage-q">答对 ' + quizSession.rightCount + ' / ' + quizSession.list.length + ' 题</h3>' +
        '<p style="font-size:13.5px;color:var(--ink-dim);margin:0 0 12px">越是平时练熟的急诊红线和避坑铁律，关键时刻越不会慌乱踩坑。</p>' +
        '<div class="quiz-foot">' +
          '<button type="button" class="btn-primary" data-quiz-start="normal">再来一组 10 题</button>' +
          (state.quiz.wrongIds.length ? '<button type="button" class="dnav-btn" data-quiz-start="wrong">重练错题（' + state.quiz.wrongIds.length + '）</button>' : '') +
        '</div>' +
      '</div>';
      return;
    }

    var item = quizSession.list[quizSession.idx];
    var answered = quizSession.chosen !== null;
    var letters = ['A', 'B', 'C', 'D'];
    var optsHtml = item.options.map(function (opt, idx) {
      var cls = 'qopt';
      if (answered) {
        if (idx === item.ans) cls += ' correct';
        else if (idx === quizSession.chosen) cls += ' wrong';
      }
      return '<button type="button" class="' + cls + '" data-quiz-ans="' + idx + '"' + (answered ? ' disabled' : '') + '>' +
        '<b>' + letters[idx] + '. </b>' + opt +
      '</button>';
    }).join('');

    var expHtml = '';
    if (answered) {
      var isOk = quizSession.chosen === item.ans;
      var dis = getDisease(item.diseaseId);
      expHtml = '<div class="quiz-exp">' +
          '<strong style="color:' + (isOk ? 'var(--green)' : 'var(--red)') + '">' + (isOk ? '判断准确！' : '注意避坑！') + '</strong> ' + item.explain +
        '</div>' +
        '<div class="quiz-foot">' +
          '<button type="button" class="btn-primary" data-quiz-next="1">' + (quizSession.idx + 1 < quizSession.list.length ? '下一题' : '查看本轮成绩') + '</button>' +
          '<button type="button" class="rel-pill" data-open-disease="' + dis.id + '">查看「' + dis.name.replace(/（.*）/, '') + '」图谱 ›</button>' +
        '</div>';
    }

    stage.innerHTML = statsHtml + '<div class="quiz-card">' +
      '<div class="triage-step">情景防坑快测 · 第 ' + (quizSession.idx + 1) + ' / ' + quizSession.list.length + ' 题</div>' +
      '<p class="quiz-scene">' + item.scene + '</p>' +
      '<div class="quiz-opts">' + optsHtml + '</div>' +
      expHtml +
    '</div>';
  }

  /* ===== 七、急诊红牌墙 & 我的收藏 ===== */
  function renderUrgent() {
    var reds = DATA.DISEASES.filter(function (d) { return d.level === 'red'; });
    var uc = $('urgent-count');
    if (uc) uc.textContent = '共 ' + reds.length + ' 项致命红牌';
    $('urgent-grid').innerHTML = reds.map(renderDiseaseCard).join('');
  }

  function renderMine() {
    var total = DATA.DISEASES.length;
    var knownIds = Object.keys(state.viewed || {}).filter(function (k) { return state.viewed[k]; });
    var savedIds = Object.keys(state.saved || {}).filter(function (k) { return state.saved[k]; });
    var quizDone = (state.quiz && state.quiz.done) || 0;

    $('mine-summary').innerHTML =
      '<div><b>' + knownIds.length + '/' + total + '</b><span>已识病症（手动）</span></div>' +
      '<div><b>' + savedIds.length + '</b><span>重点收藏</span></div>' +
      '<div><b>' + quizDone + '</b><span>快测已练</span></div>';

    $('saved-grid').innerHTML = savedIds.length
      ? savedIds.map(function (id) { return renderDiseaseCard(getDisease(id)); }).join('')
      : '<div class="empty-tip">尚未收藏病症。在任意病症详情页点右上角「收藏」即可保存。</div>';

    var clr = $('btn-clear-known');
    if (clr) clr.hidden = !knownIds.length;
    var kg = $('known-grid');
    if (kg) {
      kg.innerHTML = knownIds.length
        ? knownIds.map(function (id) { return renderDiseaseCard(getDisease(id)); }).join('')
        : '<div class="empty-tip">尚未标注已识病症。阅读病症详情后，点右上角「标为已识」即可手动记入。</div>';
    }
  }

  /* ===== 八、事件绑定 ===== */
  function bindEvents() {
    var viewer = $('atlas-viewer');
    var viewerImg = $('atlas-viewer-img');
    var viewerStage = $('atlas-viewer-stage');
    function closeAtlas() {
      if (history.state && history.state.atlas) history.back();
      else if (viewer.open) {
        if (viewer.close) viewer.close();
        else viewer.removeAttribute('open');
      }
    }
    function resetAtlasZoom() {
      viewerStage.classList.remove('zoomed');
      viewerStage.scrollTop = 0;
      viewerStage.scrollLeft = 0;
    }
    $('atlas-close').addEventListener('click', closeAtlas);
    $('atlas-fit').addEventListener('click', resetAtlasZoom);
    $('atlas-zoom').addEventListener('click', function () {
      viewerStage.classList.add('zoomed');
    });
    viewer.addEventListener('cancel', function (e) { e.preventDefault(); closeAtlas(); });
    document.addEventListener('error', function (e) {
      if (e.target.classList && e.target.classList.contains('atlas-image')) {
        var button = e.target.closest('.atlas-open');
        if (button) {
          button.innerHTML = '<span class="atlas-load-error">图谱暂未加载成功，点此重试查看大图</span>';
        }
      }
    }, true);
    $('btn-theme').addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') || 'light';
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
      var atlas = e.target.closest ? e.target.closest('[data-atlas-src]') : null;
      if (atlas) {
        viewerImg.src = atlas.getAttribute('data-atlas-src');
        viewerImg.alt = atlas.getAttribute('data-atlas-title') + '医学图解';
        $('atlas-viewer-title').textContent = atlas.getAttribute('data-atlas-title');
        resetAtlasZoom();
        if (typeof viewer.showModal === 'function') viewer.showModal();
        else viewer.setAttribute('open', '');
        try {
          history.pushState(Object.assign({}, history.state || {}, { atlas: true }), '');
        } catch (err) {}
        return;
      }
      var hq = e.target.closest ? e.target.closest('[data-hot-q]') : null;
      if (hq) {
        searchQuery = hq.getAttribute('data-hot-q') || '';
        $('search-input').value = searchQuery;
        $('search-clear').hidden = !searchQuery;
        activeRegion = 'all';
        renderBodyArea();
        return;
      }

      var jt = e.target.closest ? e.target.closest('[data-jump-tab]') : null;
      if (jt) {
        var tn = jt.getAttribute('data-jump-tab');
        prevListView = 'view-' + tn;
        if (tn === 'triage') { triageTree = null; triageStack = []; renderTriage(); }
        if (tn === 'confuse') renderConfuse();
        if (tn === 'urgent') renderUrgent();
        if (tn === 'tcm') renderTcmView();
        if (tn === 'quiz') renderQuizView();
        showView('view-' + tn, true);
        return;
      }

      var rz = e.target.closest ? e.target.closest('[data-region]') : null;
      if (rz) {
        var r = rz.getAttribute('data-region');
        if (r && r !== 'all') openZone(r, true);
        return;
      }

      var lv = e.target.closest ? e.target.closest('#zone-lvl-filter [data-lvl]') : null;
      if (lv) {
        zoneLevelFilter = lv.getAttribute('data-lvl') || 'all';
        renderZoneList();
        return;
      }

      var pk = e.target.closest ? e.target.closest('[data-pk-toggle]') : null;
      if (pk) {
        var idx = parseInt(pk.getAttribute('data-pk-toggle'), 10);
        openPkIdx = (openPkIdx === idx) ? -1 : idx;
        renderConfuse();
        return;
      }

      var ts = e.target.closest ? e.target.closest('[data-triage-start]') : null;
      if (ts) {
        var tid = ts.getAttribute('data-triage-start');
        triageTree = TOOLS.TRIAGE_TREES.filter(function (x) { return x.id === tid; })[0] || null;
        triageStack = triageTree ? [triageTree.start] : [];
        renderTriage();
        return;
      }

      var tnxt = e.target.closest ? e.target.closest('[data-triage-next]') : null;
      if (tnxt && triageTree) {
        triageStack.push(tnxt.getAttribute('data-triage-next'));
        renderTriage();
        return;
      }

      if (e.target.closest && e.target.closest('[data-triage-prev]') && triageStack.length > 1) {
        triageStack.pop();
        renderTriage();
        return;
      }

      if (e.target.closest && e.target.closest('[data-triage-reset]')) {
        triageTree = null;
        triageStack = [];
        renderTriage();
        return;
      }

      var tt = e.target.closest ? e.target.closest('[data-tcm-tab]') : null;
      if (tt) {
        activeTcmTab = tt.getAttribute('data-tcm-tab') || 'tongue';
        renderTcmView();
        return;
      }

      var ca = e.target.closest ? e.target.closest('[data-const-ans]') : null;
      if (ca) {
        var val = parseInt(ca.getAttribute('data-const-ans'), 10) || 0;
        var qObj = TCM.CONST_QUESTIONS[constIdx];
        if (qObj) {
          constScores[qObj.type] = (constScores[qObj.type] || 0) + val;
          constIdx++;
          renderTcmView();
        }
        return;
      }

      if (e.target.closest && e.target.closest('[data-const-reset]')) {
        constIdx = 0;
        constScores = {};
        renderTcmView();
        return;
      }

      var qsBtn = e.target.closest ? e.target.closest('[data-quiz-start]') : null;
      if (qsBtn) {
        startQuiz(qsBtn.getAttribute('data-quiz-start') === 'wrong');
        return;
      }

      var qa = e.target.closest ? e.target.closest('[data-quiz-ans]') : null;
      if (qa && quizSession && quizSession.chosen === null) {
        var pick = parseInt(qa.getAttribute('data-quiz-ans'), 10);
        var curQ = quizSession.list[quizSession.idx];
        quizSession.chosen = pick;
        state.quiz.done = (state.quiz.done || 0) + 1;
        var wArr = state.quiz.wrongIds || [];
        var pos = wArr.indexOf(curQ.id);
        if (pick === curQ.ans) {
          quizSession.rightCount++;
          state.quiz.right = (state.quiz.right || 0) + 1;
          if (pos !== -1) wArr.splice(pos, 1);
        } else {
          if (pos === -1) wArr.push(curQ.id);
        }
        state.quiz.wrongIds = wArr;
        saveState();
        renderQuizView();
        return;
      }

      if (e.target.closest && e.target.closest('[data-quiz-next]') && quizSession) {
        quizSession.idx++;
        quizSession.chosen = null;
        renderQuizView();
        return;
      }

      var dz = e.target.closest ? e.target.closest('[data-open-disease]') : null;
      if (dz) {
        var activeV = document.querySelector('.view.active');
        if (activeV && activeV.id !== 'view-detail') prevListView = activeV.id;
        openDisease(dz.getAttribute('data-open-disease'), true);
      }
    });

    $('btn-back-home').addEventListener('click', function () {
      var pop = !!(history.state && history.state.sub);
      activeRegion = 'all';
      renderBodyArea();
      showView('view-body', pop ? false : 'replace', null, true);
      if (pop) try { history.back(); } catch (e) {}
    });

    $('btn-triage-home').addEventListener('click', function () {
      var pop = !!(history.state && history.state.sub);
      triageTree = null;
      triageStack = [];
      showView('view-body', pop ? false : 'replace', null, true);
      if (pop) try { history.back(); } catch (e) {}
    });

    $('btn-triage-reset').addEventListener('click', function () {
      triageTree = null;
      triageStack = [];
      renderTriage();
    });

    $('btn-back-list').addEventListener('click', function () {
      var pop = !!(history.state && history.state.sub);
      if (prevListView === 'view-zone' && activeRegion !== 'all') {
        showView('view-zone', pop ? false : 'replace', null, true);
      } else {
        showView(prevListView || 'view-body', pop ? false : 'replace', null, true);
      }
      if (pop) try { history.back(); } catch (e) {}
    });

    $('btn-known').addEventListener('click', function () {
      if (!currentDiseaseId) return;
      if (state.viewed[currentDiseaseId]) delete state.viewed[currentDiseaseId];
      else state.viewed[currentDiseaseId] = Date.now();
      saveState();
      openDisease(currentDiseaseId, false, true);
      if (activeRegion !== 'all') renderZoneList();
      renderUrgent();
      renderMine();
    });

    $('btn-bookmark').addEventListener('click', function () {
      if (!currentDiseaseId) return;
      state.saved[currentDiseaseId] = !state.saved[currentDiseaseId];
      if (!state.saved[currentDiseaseId]) delete state.saved[currentDiseaseId];
      saveState();
      openDisease(currentDiseaseId, false, true);
    });

    var clrKnown = $('btn-clear-known');
    if (clrKnown) {
      clrKnown.addEventListener('click', function () {
        if (!confirm('确定清空全部已识标注，重新手动标注吗？（收藏与快测记录不受影响）')) return;
        state.viewed = {};
        saveState();
        if (activeRegion !== 'all') renderZoneList();
        renderUrgent();
        renderMine();
      });
    }

    document.querySelectorAll('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var name = tab.getAttribute('data-tab');
        if (name === 'mine') renderMine();
        if (name === 'tcm') renderTcmView();
        if (name === 'confuse') renderConfuse();
        if (name === 'quiz') renderQuizView();
        showView('view-' + name, 'replace');
      });
    });

    window.addEventListener('popstate', function (e) {
      var wasAtlasOpen = viewer.open;
      if (viewer.open) {
        if (viewer.close) viewer.close();
        else viewer.removeAttribute('open');
      }
      var st = e.state;
      // 从大图返回只关闭弹层，保留原页及其滚动位置。
      var activeView = document.querySelector('.view.active');
      if (wasAtlasOpen && st && !st.atlas && activeView && activeView.id === st.view &&
          (st.view !== 'view-detail' || st.diseaseId === currentDiseaseId)) return;
      if (!st || !st.view) {
        showView('view-body', false, null, true);
        return;
      }
      if (st.view === 'view-detail' && st.diseaseId) openDisease(st.diseaseId, false);
      else if (st.view === 'view-zone' && st.region) openZone(st.region, false, true);
      else {
        if (st.view === 'view-mine') renderMine();
        if (st.view === 'view-tcm') renderTcmView();
        if (st.view === 'view-quiz') renderQuizView();
        if (st.view === 'view-body') { activeRegion = 'all'; renderBodyArea(); }
        showView(st.view, false, null, true);
      }
    });
  }

  function boot() {
    if ($('disease-total')) $('disease-total').textContent = DATA.DISEASES.length;
    if ($('disease-atlas-total')) $('disease-atlas-total').textContent = DATA.DISEASES.length;
    if ($('urgent-total')) $('urgent-total').textContent = DATA.DISEASES.filter(function(d){return d.level === 'red';}).length;
    if ($('confusion-total')) $('confusion-total').textContent = DATA.CONFUSION_PAIRS.length;
    try { if ('scrollRestoration' in history) history.scrollRestoration = 'manual'; } catch (e) {}
    var savedTheme = 'light';
    try { savedTheme = localStorage.getItem(THEME_KEY) || 'light'; } catch (e) {}
    applyTheme(savedTheme);
    renderHotChips();
    renderBodyArea();
    renderConfuse();
    renderUrgent();
    renderTcmView();
    renderQuizView();
    renderMine();
    bindEvents();
    notifyParent();
    if (location.hash === '#tcm') { activeTcmTab = 'acupoint'; renderTcmView(); showView('view-tcm', false); }
    try { history.replaceState({ view: location.hash === '#tcm' ? 'view-tcm' : 'view-body' }, ''); } catch (e) {}
  }

  if (window.YG && window.YG.ready) window.YG.ready.then(boot);
  else boot();
})();
