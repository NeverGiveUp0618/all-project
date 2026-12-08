/* 道门八部金刚长寿秘笈 · 交互、带练行功台与修为记录引擎 */
(function () {
  'use strict';

  var DATA = window.JINGANG_DATA;
  var DG = window.JINGANG_DIAGRAMS;
  var STORE_KEY = 'jingang_practice_v1';
  var THEME_KEY = 'jingang_theme_v1';

  var state = loadState();
  var currentTab = 'books';
  var currentBook = 'jingang';
  var currentMoveId = null;

  /* 行功台状态 */
  var prac = {
    suite: 'jingang',
    reps: 5,
    speed: 'normal',
    sound: true,
    running: false,
    paused: false,
    queue: [],
    moveIdx: 0,
    repIdx: 1,
    phaseIdx: 0,
    timer: null,
    startedAt: 0,
    audioCtx: null
  };

  function $(id) { return document.getElementById(id); }

  function todayStr() {
    var d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }

  function loadState() {
    var def = { v: 1, read: {}, mastered: {}, sessions: 0, totalReps: 0, days: {}, logs: [] };
    try {
      var raw = localStorage.getItem(STORE_KEY);
      if (!raw) return def;
      var parsed = JSON.parse(raw);
      return Object.assign(def, parsed || {});
    } catch (e) {
      return def;
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify(state));
    } catch (e) {}
    notifyParent();
  }

  function notifyParent() {
    var masteredCount = Object.keys(state.mastered || {}).filter(function (k) { return state.mastered[k]; }).length;
    var readCount = Object.keys(state.read || {}).filter(function (k) { return state.read[k]; }).length;
    var parts = [];
    if (state.sessions) parts.push('行功 ' + state.sessions + ' 次');
    if (masteredCount) parts.push('精修 ' + masteredCount + '/18 式');
    else if (readCount) parts.push('已阅 ' + readCount + '/18 式');
    if (!parts.length) return;
    try {
      if (window.parent && window.parent !== window) {
        window.parent.postMessage({ type: 'yst-progress', app: 'jingang', text: parts.join(' · ') }, '*');
      }
    } catch (e) {}
  }

  function getMoveById(id) {
    for (var i = 0; i < DATA.allMoves.length; i++) {
      if (DATA.allMoves[i].id === id) return DATA.allMoves[i];
    }
    return DATA.allMoves[0];
  }

  /* ===== 时辰智慧提示（朝练金刚，夜练长寿） ===== */
  function renderShichenTip() {
    var hr = new Date().getHours();
    var el = $('shichen-tip');
    if (!el) return;
    if (hr >= 5 && hr < 11) {
      el.textContent = '晨阳初升 · 正宜修习《八部金刚功》';
    } else if (hr >= 11 && hr < 17) {
      el.textContent = '昼阳当令 · 金刚舒筋 · 长寿调息皆可';
    } else if (hr >= 17 && hr < 23) {
      el.textContent = '暮色渐沉 · 正宜静修《八部长寿功》';
    } else {
      el.textContent = '子夜养阴 · 宜轻修长寿功窃吃长生酒';
    }
  }

  /* ===== 双境主题切换（玄墨鎏金 / 古籍宣纸） ===== */
  function applyTheme(theme) {
    theme = theme === 'paper' ? 'paper' : 'ink';
    document.documentElement.setAttribute('data-theme', theme);
    var lbl = $('theme-lbl');
    if (lbl) lbl.textContent = theme === 'ink' ? '宣纸卷' : '玄墨卷';
    try { localStorage.setItem(THEME_KEY, theme); } catch (e) {}
  }

  function initTheme() {
    var saved = 'ink';
    try { saved = localStorage.getItem(THEME_KEY) || 'ink'; } catch (e) {}
    applyTheme(saved);
    $('btn-theme').addEventListener('click', function () {
      var cur = document.documentElement.getAttribute('data-theme') || 'ink';
      applyTheme(cur === 'ink' ? 'paper' : 'ink');
    });
  }

  /* ===== 视图与 History 路由（支持全面屏手势逐层返回） ===== */
  function showView(viewId, push, extra) {
    var views = document.querySelectorAll('.view');
    for (var i = 0; i < views.length; i++) {
      views[i].classList.toggle('active', views[i].id === viewId);
    }
    var tabName = (viewId === 'view-detail' || viewId === 'view-volume') ? 'books' : viewId.replace('view-', '');
    currentTab = tabName;
    var tabs = document.querySelectorAll('.tab');
    for (var j = 0; j < tabs.length; j++) {
      tabs[j].classList.toggle('active', tabs[j].getAttribute('data-tab') === tabName);
    }
    window.scrollTo({ top: 0, behavior: 'instant' });
    if (push) {
      try {
        history.pushState(Object.assign({ view: viewId, book: currentBook, moveId: currentMoveId }, extra || {}), '');
      } catch (e) {}
    }
  }

  function updateCoverStats() {
    var jgM = DATA.books.jingang.moves.filter(function (m) { return state.mastered && state.mastered[m.id]; }).length;
    var csM = DATA.books.changshou.moves.filter(function (m) { return state.mastered && state.mastered[m.id]; }).length;
    var el1 = $('stat-jg-read'), el2 = $('stat-cs-read');
    if (el1) el1.textContent = jgM ? ('已精修 ' + jgM + ' / 10 式') : '共 10 式秘笈';
    if (el2) el2.textContent = csM ? ('已精修 ' + csM + ' / 8 式') : '共 8 式秘笈';
  }

  function openBookVolume(bookKey, push) {
    renderBookList(bookKey);
    showView('view-volume', push !== false, { book: currentBook });
  }

  /* ===== 卷册与招式目录 ===== */
  function renderBookList(bookKey) {
    currentBook = bookKey === 'changshou' ? 'changshou' : 'jingang';
    var book = DATA.books[currentBook];
    var tabs = document.querySelectorAll('.stab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-book-tab') === currentBook;
      tabs[i].classList.toggle('active', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
    $('book-intro-bar').innerHTML = '<b>' + book.title + '（' + book.subtitle + '）</b>：' + book.intro;

    var html = book.moves.map(function (m) {
      var isMastered = !!(state.mastered && state.mastered[m.id]);
      var isRead = !!(state.read && state.read[m.id]);
      var stamp = isMastered
        ? '<span class="mc-stamp">精修</span>'
        : (isRead ? '<span class="mc-stamp read">已阅</span>' : '');
      var lineage = m.lineage ? '<span class="mc-lineage">' + m.lineage + '</span>' : '';
      return '<button type="button" class="move-card" data-move-id="' + m.id + '">' +
        '<div class="mc-thumb">' + DG.renderMoveSVG(m.id, { compact: true, uid: 't' }) + '</div>' +
        '<div class="mc-body">' +
          '<div class="mc-top"><span class="mc-badge">' + m.badge + '</span>' + lineage + '</div>' +
          '<div class="mc-name">' + m.name + '</div>' +
          '<div class="mc-kj">' + m.koujue.replace(/\n/g, ' ') + '</div>' +
          '<div class="mc-tags">' +
            '<span class="mc-tag">' + m.element + '</span>' +
            m.organs.slice(0, 2).map(function (o) { return '<span class="mc-tag">' + o + '</span>'; }).join('') +
          '</div>' +
        '</div>' +
        stamp +
      '</button>';
    }).join('');
    $('moves-grid').innerHTML = html;
  }

  /* ===== 招式秘笈详情页 ===== */
  function openMoveDetail(moveId, push) {
    var move = getMoveById(moveId);
    currentMoveId = move.id;
    currentBook = move.book;

    if (!state.read[move.id]) {
      state.read[move.id] = Date.now();
      saveState();
    }

    var list = DATA.books[move.book].moves;
    var idx = -1;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === move.id) { idx = i; break; }
    }
    $('detail-pos').textContent = move.badge + ' · 第 ' + (idx + 1) + ' / ' + list.length + ' 式';
    $('btn-prev-move').disabled = idx <= 0;
    $('btn-next-move').disabled = idx >= list.length - 1;
    $('btn-prev-move').dataset.target = idx > 0 ? list[idx - 1].id : '';
    $('btn-next-move').dataset.target = idx < list.length - 1 ? list[idx + 1].id : '';

    var mastered = !!(state.mastered && state.mastered[move.id]);
    var stepsHtml = move.steps.map(function (st) {
      return '<li class="step-item"><span class="step-ph">' + st.phase + '</span><span>' + st.text + '</span></li>';
    }).join('');

    $('detail-content').innerHTML =
      '<div class="sp-layout">' +
        '<div class="sp-art">' +
          '<div id="detail-svg-host" style="width:100%;display:grid;place-items:center">' + DG.renderMoveSVG(move.id, { uid: 'd' }) + '</div>' +
          '<div class="sp-art-actions">' +
            '<button type="button" class="art-btn" id="btn-anim-toggle">暂停演示</button>' +
            '<button type="button" class="art-btn" id="btn-anim-speed">慢放 0.65x</button>' +
          '</div>' +
          '<div class="sp-art-actions">' +
            '<button type="button" class="art-btn" id="btn-single-prac">单式带练</button>' +
            '<button type="button" class="art-btn cinnabar' + (mastered ? ' stamped' : '') + '" id="btn-toggle-master">' +
              (mastered ? '已盖精修印' : '盖精修朱印') +
            '</button>' +
          '</div>' +
        '</div>' +
        '<div class="sp-text">' +
          '<div class="sp-head">' +
            '<div>' +
              '<div class="sp-badge-row">' +
                '<span class="mc-badge">' + DATA.books[move.book].title + ' · ' + move.badge + '</span>' +
                '<span class="mc-tag">' + move.element + '</span>' +
                (move.lineage ? '<span class="mc-lineage">' + move.lineage + '</span>' : '') +
              '</div>' +
              '<h2 class="sp-title">' + move.name + '</h2>' +
            '</div>' +
            '<div class="sp-seal-big">' + move.seal + '</div>' +
          '</div>' +
          '<div class="sp-koujue">' + move.koujue + '</div>' +
          '<div class="sp-block"><h4>身法步骤（建议 ' + move.defaultReps + ' / 7 / 9 遍）</h4><ol class="step-list">' + stepsHtml + '</ol></div>' +
          '<div class="sp-block"><h4>内功心法与呼吸</h4><div class="sp-box"><b>心法：</b>' + move.mind + '<br><br><b>呼吸：</b>' + move.breath + '</div></div>' +
          '<div class="sp-block"><h4>主调经络与功效</h4>' +
            '<div class="sp-chips">' + move.meridians.concat(move.organs).map(function (c) { return '<span class="sp-chip">' + c + '</span>'; }).join('') + '</div>' +
            '<div class="sp-box">' + move.benefit + '</div>' +
          '</div>' +
          '<div class="sp-block"><h4>练功忌讳</h4><div class="sp-box warn">' + move.caution + '</div></div>' +
        '</div>' +
      '</div>';

    var animCtrl = DG.startMoveAnimation($('detail-svg-host'), move.id, { speed: 1.0 });
    $('btn-anim-toggle').addEventListener('click', function () {
      if (!animCtrl) return;
      animCtrl.paused = !animCtrl.paused;
      this.textContent = animCtrl.paused ? '播放演示' : '暂停演示';
    });
    $('btn-anim-speed').addEventListener('click', function () {
      if (!animCtrl) return;
      animCtrl.speed = animCtrl.speed < 0.9 ? 1.0 : 0.65;
      this.textContent = animCtrl.speed < 0.9 ? '恢复 1.0x' : '慢放 0.65x';
    });
    $('btn-toggle-master').addEventListener('click', function () {
      state.mastered[move.id] = !state.mastered[move.id];
      if (!state.mastered[move.id]) delete state.mastered[move.id];
      saveState();
      openMoveDetail(move.id, false);
    });
    $('btn-single-prac').addEventListener('click', function () {
      startPracticeSession([move], prac.reps, move.name + ' · 单式专练');
    });

    showView('view-detail', push !== false, { moveId: move.id });
  }

  /* ===== Web Audio 古磬 / 木鱼清越提示音（零外网依赖） ===== */
  function playBell(kind) {
    if (!prac.sound) return;
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      if (!prac.audioCtx) prac.audioCtx = new AC();
      var ctx = prac.audioCtx;
      if (ctx.state === 'suspended') ctx.resume();

      var now = ctx.currentTime;
      var osc = ctx.createOscillator();
      var gain = ctx.createGain();
      if (kind === 'move') {
        /* 清越古磬声（换式） */
        osc.type = 'sine';
        osc.frequency.setValueAtTime(528, now);
        osc.frequency.exponentialRampToValueAtTime(522, now + 1.1);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0008, now + 1.3);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 1.35);
      } else {
        /* 温润木鱼声（换遍/呼吸节拍） */
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(340, now);
        osc.frequency.exponentialRampToValueAtTime(210, now + 0.14);
        gain.gain.setValueAtTime(0.001, now);
        gain.gain.linearRampToValueAtTime(0.14, now + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.001, now + 0.22);
        osc.connect(gain); gain.connect(ctx.destination);
        osc.start(now); osc.stop(now + 0.24);
      }
    } catch (e) {}
  }

  /* ===== 带练行功台逻辑 ===== */
  function getSuiteQueue(suite) {
    if (suite === 'changshou5') return DATA.books.changshou.moves.slice(0, 5);
    if (suite === 'changshou8') return DATA.books.changshou.moves.slice();
    return DATA.books.jingang.moves.slice();
  }

  function getSpeedFactor() {
    if (prac.speed === 'slow') return 1.25;
    if (prac.speed === 'brisk') return 0.72;
    return 1.0;
  }

  function updateEstimate() {
    var q = getSuiteQueue(prac.suite);
    var totalSec = 0;
    var fac = getSpeedFactor();
    for (var i = 0; i < q.length; i++) {
      var reps = (q[i].index === 0 || q[i].index === 9) ? 1 : prac.reps;
      totalSec += reps * (q[i].beatSec || 10) * fac;
    }
    var min = Math.max(1, Math.round(totalSec / 60));
    $('prac-est').textContent = '共 ' + q.length + ' 式 · 预计约 ' + min + ' 分钟';
  }

  function stopPracticeTimer() {
    if (prac.timer) { clearInterval(prac.timer); prac.timer = null; }
  }

  function startPracticeSession(queue, reps, label) {
    stopPracticeTimer();
    prac.queue = queue;
    prac.reps = reps;
    prac.label = label;
    prac.moveIdx = 0;
    prac.repIdx = 1;
    prac.phaseIdx = 0;
    prac.running = true;
    prac.paused = false;
    prac.startedAt = Date.now();
    prac.completedReps = 0;

    $('prac-setup').hidden = true;
    $('prac-done').hidden = true;
    $('prac-stage').hidden = false;
    $('st-book-tag').textContent = label;
    $('btn-st-toggle').textContent = '暂 停';
    $('btn-st-sound').textContent = prac.sound ? '声开' : '静音';

    showView('view-practice', true, { practicing: true });
    renderStageFrame(true);
    scheduleTick();
  }

  function currentMoveTargetReps(move) {
    if (prac.queue.length > 1 && (move.index === 0 || move.index === 9)) return 1;
    return prac.reps;
  }

  function renderStageFrame(isNewMove) {
    var move = prac.queue[prac.moveIdx];
    var targetReps = currentMoveTargetReps(move);
    var cues = move.cues || ['调匀呼吸，行气导引'];
    var phaseLabels = ['吸气起势', '蓄劲定势', '呼气还原'];

    $('st-move-idx').textContent = (prac.moveIdx + 1) + ' / ' + prac.queue.length;
    $('st-bar-fill').style.width = Math.round(((prac.moveIdx + (prac.repIdx - 1) / targetReps) / prac.queue.length) * 100) + '%';
    $('st-badge').textContent = move.badge + ' · ' + move.element;
    $('st-title').textContent = move.name;
    $('st-rep').textContent = prac.repIdx + ' / ' + targetReps;
    $('st-phase').textContent = phaseLabels[prac.phaseIdx % 3];
    $('st-cue').textContent = cues[prac.phaseIdx % cues.length];
    $('st-koujue').textContent = move.koujue;

    if (isNewMove) {
      $('st-svg').innerHTML = DG.renderMoveSVG(move.id, { uid: 'p' });
      prac.animCtrl = DG.startMoveAnimation($('st-svg'), move.id, { speed: 1 / getSpeedFactor() });
      playBell('move');
    } else if (prac.phaseIdx === 0) {
      playBell('rep');
    }

    var ring = $('st-breath-ring');
    ring.classList.remove('inhale', 'exhale');
    if (prac.phaseIdx === 0 || prac.phaseIdx === 1) ring.classList.add('inhale');
    else ring.classList.add('exhale');
  }

  function scheduleTick() {
    stopPracticeTimer();
    var move = prac.queue[prac.moveIdx];
    var stepMs = Math.max(1800, Math.round(((move.beatSec || 10) * 1000 * getSpeedFactor()) / 3));
    prac.timer = setInterval(function () {
      if (!prac.running || prac.paused) return;
      prac.phaseIdx++;
      if (prac.phaseIdx >= 3) {
        prac.phaseIdx = 0;
        prac.completedReps++;
        var targetReps = currentMoveTargetReps(prac.queue[prac.moveIdx]);
        if (prac.repIdx < targetReps) {
          prac.repIdx++;
          renderStageFrame(false);
        } else {
          if (prac.moveIdx < prac.queue.length - 1) {
            prac.moveIdx++;
            prac.repIdx = 1;
            renderStageFrame(true);
            scheduleTick();
          } else {
            finishPractice();
          }
        }
      } else {
        renderStageFrame(false);
      }
    }, stepMs);
  }

  function recalcFromLogs() {
    var logs = state.logs || [];
    var days = {};
    for (var i = 0; i < logs.length; i++) {
      if (logs[i] && logs[i].date) days[logs[i].date] = (days[logs[i].date] || 0) + 1;
    }
    state.sessions = logs.length;
    state.days = days;
  }

  function addManualLog(label, note) {
    state.logs = state.logs || [];
    state.logs.unshift({
      id: Date.now() + '_' + Math.random().toString(36).slice(2, 6),
      date: todayStr(),
      label: label,
      note: (note || '').trim()
    });
    if (state.logs.length > 200) state.logs = state.logs.slice(0, 200);
    recalcFromLogs();
    saveState();
    renderRecord();
  }

  function removeManualLog(idx) {
    if (!state.logs || idx < 0 || idx >= state.logs.length) return;
    state.logs.splice(idx, 1);
    recalcFromLogs();
    saveState();
    renderRecord();
  }

  function finishPractice() {
    stopPracticeTimer();
    prac.running = false;
    playBell('move');

    var sec = Math.max(10, Math.round((Date.now() - prac.startedAt) / 1000));
    var min = Math.max(1, Math.round(sec / 60));

    /* 不自动计次：行功次数由用户自行手动标注 */
    $('prac-stage').hidden = true;
    $('prac-done').hidden = false;
    $('done-title').textContent = prac.label + ' · 圆满收功';
    $('done-stats').innerHTML =
      '<div><b>' + min + ' 分</b><span>本轮跟随用时</span></div>' +
      '<div><b>' + Math.max(1, prac.completedReps) + ' 遍</b><span>本轮演示遍数</span></div>' +
      '<div><b>' + (+state.sessions || 0) + ' 次</b><span>已手动标注</span></div>';
    var markBtn = $('btn-done-mark');
    if (markBtn) {
      markBtn.disabled = false;
      markBtn.textContent = '手动记入今日行功';
    }
  }

  /* ===== 经络速查 & 道长心法总纲 ===== */
  function renderMeridianAndDoctrine() {
    $('meridian-grid').innerHTML = DATA.meridianMap.map(function (item) {
      var btns = item.moves.map(function (id) {
        var m = getMoveById(id);
        var cls = m.book === 'jingang' ? 'yang' : 'yin';
        return '<button type="button" class="mer-link ' + cls + '" data-open-move="' + m.id + '">' +
          (m.book === 'jingang' ? '金刚·' : '长寿·') + m.short + '</button>';
      }).join('');
      return '<div class="mer-card"><h3>' + item.name + '</h3><p>' + item.desc + '</p><div class="mer-links">' + btns + '</div></div>';
    }).join('');

    $('doctrine-list').innerHTML = DATA.doctrines.map(function (d) {
      return '<article class="doc-card">' +
        '<span class="doc-tag">' + d.tag + '</span>' +
        '<h3>' + d.title + '</h3>' +
        '<div class="doc-quote">「' + d.quote + '」</div>' +
        '<p>' + d.body + '</p>' +
      '</article>';
    }).join('');
  }

  /* ===== 修为录 ===== */
  function renderRecord() {
    var sessions = +state.sessions || 0;
    var realm = DATA.realms[0];
    var nextRealm = null;
    for (var i = 0; i < DATA.realms.length; i++) {
      if (sessions >= DATA.realms[i].minSessions) {
        realm = DATA.realms[i];
        nextRealm = DATA.realms[i + 1] || null;
      }
    }
    var pct = 100;
    var nextTip = '已至山门最高化境，惟愿日日不辍。';
    if (nextRealm) {
      pct = Math.min(100, Math.round(((sessions - realm.minSessions) / (nextRealm.minSessions - realm.minSessions)) * 100));
      nextTip = '再行功 ' + (nextRealm.minSessions - sessions) + ' 次可晋升「' + nextRealm.name + '」';
    }

    var masteredCount = Object.keys(state.mastered || {}).filter(function (k) { return state.mastered[k]; }).length;
    var activeDays = Object.keys(state.days || {}).length;

    $('realm-card').innerHTML =
      '<div class="realm-top">' +
        '<div><div class="realm-name">' + realm.name + '</div><div class="realm-desc">' + realm.desc + '</div></div>' +
        '<div class="seal-stamp">山门<br>修为</div>' +
      '</div>' +
      '<div class="realm-bar"><i style="width:' + pct + '%"></i></div>' +
      '<div class="realm-desc">' + nextTip + '</div>' +
      '<div class="realm-nums">' +
        '<div><b>' + sessions + '</b><span>累计行功次数</span></div>' +
        '<div><b>' + activeDays + '</b><span>修习天数</span></div>' +
        '<div><b>' + masteredCount + '/18</b><span>已盖精修印</span></div>' +
      '</div>';

    $('stamp-wall').innerHTML = DATA.allMoves.map(function (m) {
      var isM = !!(state.mastered && state.mastered[m.id]);
      var isR = !!(state.read && state.read[m.id]);
      var cls = isM ? 'mastered' : (isR ? 'read' : '');
      var txt = isM ? '精修' : (isR ? '已阅' : '未启');
      return '<button type="button" class="sw-item" data-open-move="' + m.id + '">' +
        '<div><strong>' + m.short + '</strong><small>' + (m.book === 'jingang' ? '金刚' : '长寿') + ' · ' + m.badge + '</small></div>' +
        '<span class="sw-mark ' + cls + '">' + txt + '</span>' +
      '</button>';
    }).join('');

    var logs = state.logs || [];
    $('log-list').innerHTML = logs.length
      ? logs.slice(0, 30).map(function (l, idx) {
          var detail = l.note ? (' · ' + l.note) : (l.reps ? (' · ' + l.reps + ' 遍') : '');
          return '<div class="log-row"><span><b>' + l.label + '</b>' + detail + '</span><span><span style="color:var(--ink-dim)">' + l.date + '</span><button type="button" class="log-del" data-del-log="' + idx + '">删</button></span></div>';
        }).join('')
      : '<div class="log-empty">尚未标注行功记录。练完后点上方按钮由你自己记一笔。</div>';
  }

  /* ===== 事件绑定 ===== */
  function bindEvents() {
    /* 封面启卷按钮 → 进入专属卷册页 */
    document.querySelectorAll('[data-open-book]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        openBookVolume(btn.getAttribute('data-open-book'), true);
      });
    });
    document.querySelectorAll('[data-jump-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var name = btn.getAttribute('data-jump-tab');
        if (name === 'record') renderRecord();
        showView('view-' + name, true);
      });
    });
    $('btn-back-cover').addEventListener('click', function () {
      updateCoverStats();
      showView('view-books', true);
    });

    /* 卷上 / 卷下切换 */
    document.querySelectorAll('.stab').forEach(function (btn) {
      btn.addEventListener('click', function () {
        renderBookList(btn.getAttribute('data-book-tab'));
      });
    });

    /* 点击招式卡片进入秘笈详情 */
    $('moves-grid').addEventListener('click', function (e) {
      var card = e.target.closest ? e.target.closest('.move-card') : null;
      if (card) openMoveDetail(card.getAttribute('data-move-id'), true);
    });

    /* 详情页返回与上下翻页 */
    $('btn-back-books').addEventListener('click', function () {
      openBookVolume(currentBook, true);
    });
    $('btn-prev-move').addEventListener('click', function () {
      var t = this.dataset.target;
      if (t) openMoveDetail(t, false);
    });
    $('btn-next-move').addEventListener('click', function () {
      var t = this.dataset.target;
      if (t) openMoveDetail(t, false);
    });

    /* 经络速查 / 修为墙点击直达招式 */
    document.addEventListener('click', function (e) {
      var el = e.target.closest ? e.target.closest('[data-open-move]') : null;
      if (el) openMoveDetail(el.getAttribute('data-open-move'), true);
    });

    /* 底栏切换 */
    document.querySelectorAll('.tab').forEach(function (tab) {
      tab.addEventListener('click', function () {
        var name = tab.getAttribute('data-tab');
        if (prac.running && name !== 'practice') {
          stopPracticeTimer();
          prac.running = false;
          $('prac-stage').hidden = true;
          $('prac-setup').hidden = false;
        }
        if (name === 'books') updateCoverStats();
        if (name === 'record') renderRecord();
        showView('view-' + name, true);
      });
    });

    /* 行功台配置 */
    $('prac-suite-grid').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.choice-btn') : null;
      if (!btn) return;
      document.querySelectorAll('#prac-suite-grid .choice-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      prac.suite = btn.getAttribute('data-suite');
      updateEstimate();
    });
    $('prac-reps-row').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.pill-btn') : null;
      if (!btn) return;
      document.querySelectorAll('#prac-reps-row .pill-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      prac.reps = +btn.getAttribute('data-reps') || 5;
      updateEstimate();
    });
    $('prac-speed-row').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.pill-btn') : null;
      if (!btn) return;
      document.querySelectorAll('#prac-speed-row .pill-btn').forEach(function (b) { b.classList.remove('active'); });
      btn.classList.add('active');
      prac.speed = btn.getAttribute('data-speed') || 'normal';
      updateEstimate();
    });
    $('prac-sound').addEventListener('change', function () { prac.sound = !!this.checked; });

    $('btn-start-prac').addEventListener('click', function () {
      var titles = {
        jingang: '八部金刚功 · 全套',
        changshou5: '长寿功 · 原传五部',
        changshou8: '八部长寿功 · 全套'
      };
      startPracticeSession(getSuiteQueue(prac.suite), prac.reps, titles[prac.suite]);
    });

    $('btn-st-sound').addEventListener('click', function () {
      prac.sound = !prac.sound;
      this.textContent = prac.sound ? '声开' : '静音';
      $('prac-sound').checked = prac.sound;
    });
    $('btn-st-quit').addEventListener('click', function () {
      stopPracticeTimer();
      prac.running = false;
      $('prac-stage').hidden = true;
      $('prac-setup').hidden = false;
    });
    $('btn-st-toggle').addEventListener('click', function () {
      prac.paused = !prac.paused;
      if (prac.animCtrl) prac.animCtrl.paused = prac.paused;
      this.textContent = prac.paused ? '继 续' : '暂 停';
    });
    $('btn-st-prev').addEventListener('click', function () {
      if (prac.moveIdx > 0) {
        prac.moveIdx--; prac.repIdx = 1; prac.phaseIdx = 0;
        renderStageFrame(true); scheduleTick();
      }
    });
    $('btn-st-next').addEventListener('click', function () {
      if (prac.moveIdx < prac.queue.length - 1) {
        prac.moveIdx++; prac.repIdx = 1; prac.phaseIdx = 0;
        renderStageFrame(true); scheduleTick();
      } else {
        finishPractice();
      }
    });
    $('btn-done-mark').addEventListener('click', function () {
      addManualLog(prac.label || '金刚长寿功', '');
      this.disabled = true;
      this.textContent = '已记入今日行功';
    });
    $('btn-done-back').addEventListener('click', function () {
      $('prac-done').hidden = true;
      $('prac-setup').hidden = false;
      renderRecord();
    });

    /* 手动标注行功 & 删除撤销 */
    $('btn-log-jg').addEventListener('click', function () {
      var noteEl = $('manual-note');
      addManualLog('八部金刚功', noteEl ? noteEl.value : '');
      if (noteEl) noteEl.value = '';
    });
    $('btn-log-cs').addEventListener('click', function () {
      var noteEl = $('manual-note');
      addManualLog('八部长寿功', noteEl ? noteEl.value : '');
      if (noteEl) noteEl.value = '';
    });
    $('log-list').addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('[data-del-log]') : null;
      if (btn) removeManualLog(+btn.getAttribute('data-del-log'));
    });

    /* 键盘左右键翻页 */
    document.addEventListener('keydown', function (e) {
      if ($('view-detail').classList.contains('active')) {
        if (e.key === 'ArrowLeft' && !$('btn-prev-move').disabled) $('btn-prev-move').click();
        if (e.key === 'ArrowRight' && !$('btn-next-move').disabled) $('btn-next-move').click();
      }
    });

    /* 全面屏手势返回 */
    window.addEventListener('popstate', function (e) {
      var st = e.state;
      if (!st || !st.view) {
        stopPracticeTimer();
        prac.running = false;
        $('prac-stage').hidden = true;
        $('prac-setup').hidden = false;
        renderBookList(currentBook);
        showView('view-books', false);
        return;
      }
      if (st.view === 'view-detail' && st.moveId) {
        openMoveDetail(st.moveId, false);
      } else if (st.view === 'view-volume') {
        openBookVolume(st.book || currentBook, false);
      } else {
        if (st.view === 'view-record') renderRecord();
        if (st.view === 'view-books') updateCoverStats();
        showView(st.view, false);
      }
    });
  }

  /* ===== 启动 ===== */
  function boot() {
    initTheme();
    renderShichenTip();
    updateCoverStats();
    renderBookList('jingang');
    renderMeridianAndDoctrine();
    renderRecord();
    updateEstimate();
    bindEvents();
    notifyParent();
    try { history.replaceState({ view: 'view-books', book: 'jingang' }, ''); } catch (e) {}
  }

  if (window.YG && window.YG.ready) {
    window.YG.ready.then(boot);
  } else {
    boot();
  }
})();
