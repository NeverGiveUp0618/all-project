/* 进度守护（2026-11-04）——起因：用户在微信里刷了 4000 多道题，退出微信再打开，整个站点的 localStorage 被清空。
   纯静态站没有服务器，能做的是四层：
   ① 申请「持久存储」，降低被浏览器主动回收的概率；
   ② 把本域所有学习进度（除缓存类键）镜像进 IndexedDB——只增不减、从不覆盖更新的数据；
      启动时若发现 localStorage 缺键而镜像里有，就自动补回（只补缺的，不覆盖现有）；
   ③ 备份提醒（首页横幅 + 子站底部提示）——提醒用户及时备份；
   ④ 可选「GitHub 私密 Gist 自动云备份」（2026-12-25）：用户配置最小权限 gist Token 与间隔后，
      在微信或任意浏览器打开站点即按间隔后台静默上传，不覆盖空数据；换设备或清缓存后粘 Token 一键找回。
   同域（nevergiveup0618.github.io）下所有项目共用 localStorage，所以一份 guard.js 管全部。
   用法：<script src=".../all-project/guard.js"></script>；加 ?reload=1 时（直开子站）补回后自动刷新一次。
   对外：window.YG = {ready, snapshot, restore, markExport, lastExport, nudge, cloudCfg, saveCloudCfg, cloudBackup, cloudRestore, cloudMaybe} */
(function () {
  'use strict';
  var SKIP = /^(yst_stat_|wst_last$|wst_usage$|yg_)/;     // 与 backup.html 的 SKIP 同口径，另加本模块自己的键
  var DB = 'yg_guard', ST = 'snap', KEY = 'latest';
  var me = document.currentScript && document.currentScript.src || '';
  var wantReload = /[?&]reload=1/.test(me);

  function openDB() {
    return new Promise(function (ok, no) {
      try {
        var r = indexedDB.open(DB, 1);
        r.onupgradeneeded = function () { r.result.createObjectStore(ST); };
        r.onsuccess = function () { ok(r.result); };
        r.onerror = function () { no(r.error); };
      } catch (e) { no(e); }
    });
  }
  function getSnap() {
    return openDB().then(function (db) {
      return new Promise(function (ok) {
        var q = db.transaction(ST, 'readonly').objectStore(ST).get(KEY);
        q.onsuccess = function () { ok(q.result || null); };
        q.onerror = function () { ok(null); };
      });
    }).catch(function () { return null; });
  }
  function putSnap(obj) {
    return openDB().then(function (db) {
      return new Promise(function (ok) {
        var tx = db.transaction(ST, 'readwrite');
        tx.objectStore(ST).put(obj, KEY);
        tx.oncomplete = function () { ok(true); };
        tx.onerror = function () { ok(false); };
      });
    }).catch(function () { return false; });
  }
  function localAll() {
    var o = {};
    try {
      for (var i = 0; i < localStorage.length; i++) {
        var k = localStorage.key(i);
        if (k && !SKIP.test(k)) o[k] = localStorage.getItem(k);
      }
    } catch (e) {}
    return o;
  }

  // 镜像：以「已有镜像」为底，用当前 localStorage 覆盖同名键；绝不因为 localStorage 变少而删镜像
  function snapshot() {
    return getSnap().then(function (old) {
      var data = (old && old.data) || {}, cur = localAll(), k, n = 0;
      for (k in cur) { if (data[k] !== cur[k]) { data[k] = cur[k]; n++; } }
      if (!n && old) return false;
      return putSnap({ at: Date.now(), data: data });
    });
  }

  // 补回：只补 localStorage 里没有的键
  function restore() {
    return getSnap().then(function (s) {
      if (!s || !s.data) return 0;
      var n = 0, k;
      for (k in s.data) {
        try {
          if (localStorage.getItem(k) === null) { localStorage.setItem(k, s.data[k]); n++; }
        } catch (e) {}
      }
      return n;
    });
  }

  function toast(msg) {
    try {
      var d = document.createElement('div');
      d.textContent = msg;
      d.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);z-index:99999;background:#1f2a1f;color:#cfe8c9;' +
        'border:1px solid #4c7a4c;border-radius:10px;padding:9px 14px;font:13px/1.5 sans-serif;max-width:86vw;text-align:center';
      (document.body || document.documentElement).appendChild(d);
      setTimeout(function () { d.remove(); }, 6000);
    } catch (e) {}
  }

  // ① 持久存储
  try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); } catch (e) {}

  var ready = restore().then(function (n) {
    if (n > 0) {
      try { localStorage.setItem('yg_restored', JSON.stringify({ at: Date.now(), n: n })); } catch (e) {}
      if (wantReload) {
        var f = 'yg_reloaded';
        try { if (!sessionStorage.getItem(f)) { sessionStorage.setItem(f, '1'); location.reload(); return n; } } catch (e) {}
      }
      toast('已从本机镜像找回 ' + n + ' 项学习进度');
    }
    return n;
  }).catch(function () { return 0; });

  // ② 镜像时机：启动后、每 20 秒、切后台/关页
  ready.then(function () { snapshot(); setInterval(snapshot, 20000); });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') snapshot(); });
  window.addEventListener('pagehide', function () { snapshot(); });

  // ③ 备份时间戳（backup.html 导出时写；首页横幅读）
  function markExport() { try { localStorage.setItem('yg_export', String(Date.now())); } catch (e) {} }
  function lastExport() { try { return +localStorage.getItem('yg_export') || 0; } catch (e) { return 0; } }

  // ④ 备份提示（2026-11-06）：在子站里学了 3 分钟、且 15 天没导出过（2026-11-08 由 3 天改为 15 天） → 底部弹一条（每天最多一次；首页有自己的横幅，不重复）
  function nudge(force) {
    try {
      if (document.getElementById('ygBar') || document.getElementById('ygNudge')) return false;
      var day = Math.floor(Date.now() / 864e5), last = lastExport();
      if (!force) {
        if (last && Date.now() - last < 15 * 864e5) return false;
        if (+localStorage.getItem('yg_nudge') === day) return false;
        if (!Object.keys(localAll()).length) return false;
      }
      localStorage.setItem('yg_nudge', String(day));
      var d = document.createElement('div'); d.id = 'ygNudge';
      d.style.cssText = 'position:fixed;left:10px;right:10px;bottom:12px;z-index:99998;background:#3a2a12;color:#ffe2b0;border:1px solid #b9812c;border-radius:12px;padding:10px 12px;font:13px/1.5 sans-serif;display:flex;gap:10px;align-items:center;box-shadow:0 4px 18px rgba(0,0,0,.4)';
      var days = last ? Math.floor((Date.now() - last) / 864e5) + ' 天没' : '还没';
      d.innerHTML = '<span style="flex:1">学习进度' + days + '备份了。微信一清存储就可能全丢，花 10 秒导出一份吧。</span>' +
        '<a href="https://nevergiveup0618.github.io/all-project/backup.html" style="color:#1b1304;background:#e0a94a;border-radius:8px;padding:6px 10px;text-decoration:none;white-space:nowrap">去备份</a>' +
        '<a href="#" style="color:#c9a66b;text-decoration:none">稍后</a>';
      d.lastChild.onclick = function (e) { e.preventDefault(); d.remove(); };
      (document.body || document.documentElement).appendChild(d);
      return true;
    } catch (e) { return false; }
  }
  if (!/\/all-project\//.test(location.pathname)) setTimeout(function () { nudge(false); }, 180000);

  // ⑤ GitHub 私密 Gist 自动云备份（2026-12-25）
  // 配置存在 yg_gist_cfg（以 yg_ 开头，绝不进入任何备份导出或云端上传，保障 Token 安全）
  var CFG_KEY = 'yg_gist_cfg', LOCK_KEY = 'yg_gist_lock', GIST_FILE = 'yishutang-backup-latest.json';
  var cloudBusy = false;

  function cloudCfg() {
    var def = { token: '', gistId: '', enabled: false, intervalMin: 1440, lastSync: 0, lastHash: '', lastCount: 0, lastErr: '' };
    try {
      var raw = localStorage.getItem(CFG_KEY);
      if (!raw) return def;
      var o = JSON.parse(raw);
      if (o && typeof o === 'object') {
        for (var k in def) if (o[k] !== undefined) def[k] = o[k];
      }
    } catch (e) {}
    return def;
  }

  function saveCloudCfg(patch) {
    var cfg = cloudCfg();
    if (patch && typeof patch === 'object') {
      for (var k in patch) if (patch[k] !== undefined) cfg[k] = patch[k];
    }
    try { localStorage.setItem(CFG_KEY, JSON.stringify(cfg)); } catch (e) {}
    return cfg;
  }

  function buildBackupPayload() {
    var cur = localAll(), keys = Object.keys(cur).sort(), data = {};
    for (var i = 0; i < keys.length; i++) {
      var k = keys[i], v = cur[k];
      try { data[k] = JSON.parse(v); } catch (e) { data[k] = v; }
    }
    var dataJson = JSON.stringify(data);
    // 轻量哈希（FNV-1a 32-bit + 长度），用于判断数据是否相对上次备份有变化
    var h = 2166136261;
    for (var j = 0; j < dataJson.length; j++) {
      h ^= dataJson.charCodeAt(j);
      h = (h + (h << 1) + (h << 4) + (h << 7) + (h << 8) + (h << 24)) >>> 0;
    }
    var payload = JSON.stringify({
      t: 'yishutang-backup', v: 2,
      at: new Date().toISOString().slice(0, 19).replace('T', ' '),
      host: location.host || '', n: keys.length, data: data
    });
    return { payload: payload, count: keys.length, hash: keys.length + ':' + dataJson.length + ':' + h.toString(36) };
  }

  function ghReq(token, path, method, body) {
    if (typeof fetch !== 'function') return Promise.reject(new Error('当前浏览器不支持网络同步'));
    var opts = {
      method: method || 'GET',
      headers: {
        'Accept': 'application/vnd.github+json',
        'Authorization': 'Bearer ' + token.trim()
      }
    };
    if (body !== undefined) {
      opts.headers['Content-Type'] = 'application/json';
      opts.body = JSON.stringify(body);
    }
    return fetch('https://api.github.com' + path, opts).then(function (res) {
      return res.text().then(function (txt) {
        var json = null;
        try { json = txt ? JSON.parse(txt) : null; } catch (e) {}
        if (!res.ok) {
          var msg = 'HTTP ' + res.status;
          if (res.status === 401) msg = 'Token 无效或已过期，请检查后重新粘贴';
          else if (res.status === 403) msg = 'Token 权限不足，请确认已勾选 gist 权限';
          else if (res.status === 404) msg = '云端找不到对应的 Gist';
          else if (json && json.message) msg = json.message;
          var err = new Error(msg);
          err.status = res.status;
          throw err;
        }
        return json;
      });
    }, function () {
      var err = new Error('网络暂时连不上 GitHub，稍后会自动重试');
      err.network = true;
      throw err;
    });
  }

  function cloudFindGist(token) {
    return ghReq(token, '/gists?per_page=30', 'GET').then(function (list) {
      if (!Array.isArray(list)) return null;
      for (var i = 0; i < list.length; i++) {
        if (list[i] && list[i].files && list[i].files[GIST_FILE]) return list[i].id;
      }
      return null;
    });
  }

  function cloudBackup(opts) {
    opts = opts || {};
    var force = !!opts.force;
    var cfg = cloudCfg();
    var token = (opts.token !== undefined ? opts.token : cfg.token || '').trim();
    if (!token) return Promise.resolve({ ok: false, skipped: true, reason: '未配置 Token' });
    if (!force && !cfg.enabled) return Promise.resolve({ ok: false, skipped: true, reason: '未开启自动备份' });
    if (cloudBusy) return Promise.resolve({ ok: false, skipped: true, reason: '正在备份中' });

    var now = Date.now();
    if (!force) {
      var intervalMs = Math.max(5, +cfg.intervalMin || 1440) * 60000;
      if (cfg.lastSync && now - cfg.lastSync < intervalMs) {
        return Promise.resolve({ ok: false, skipped: true, reason: '未到间隔时间' });
      }
      // 跨 iframe/标签页防并发锁（30 秒）
      try {
        var lk = +localStorage.getItem(LOCK_KEY) || 0;
        if (lk && now - lk < 30000) return Promise.resolve({ ok: false, skipped: true, reason: '其他页面正在备份' });
      } catch (e) {}
    }

    var built = buildBackupPayload();
    if (built.count === 0) {
      return Promise.resolve({ ok: false, skipped: true, reason: '本机暂无学习进度，已跳过覆盖云端' });
    }
    if (!force && cfg.lastCount >= 5 && built.count <= Math.floor(cfg.lastCount * 0.4)) {
      var warnMsg = '本机进度项骤减（' + cfg.lastCount + '→' + built.count + '），已暂停自动覆盖云端，请检查是否需要恢复';
      saveCloudCfg({ lastErr: warnMsg });
      return Promise.resolve({ ok: false, skipped: true, reason: warnMsg });
    }
    if (!force && cfg.lastHash && built.hash === cfg.lastHash) {
      saveCloudCfg({ lastSync: now, lastErr: '' });
      return Promise.resolve({ ok: true, skipped: true, reason: '进度无变化，无需重复上传', count: built.count });
    }

    cloudBusy = true;
    try { localStorage.setItem(LOCK_KEY, String(now)); } catch (e) {}

    var files = {};
    files[GIST_FILE] = { content: built.payload };
    var targetId = (opts.gistId !== undefined ? opts.gistId : cfg.gistId || '').trim();

    function createNew() {
      return ghReq(token, '/gists', 'POST', {
        description: '易术堂学习进度自动备份（私密）',
        public: false,
        files: files
      });
    }

    function uploadTo(gid) {
      if (!gid) return createNew();
      return ghReq(token, '/gists/' + encodeURIComponent(gid), 'PATCH', { files: files }).catch(function (err) {
        if (err && err.status === 404) return createNew();
        throw err;
      });
    }

    var p = targetId
      ? uploadTo(targetId)
      : cloudFindGist(token).then(function (found) { return uploadTo(found); });

    return p.then(function (res) {
      var gid = (res && res.id) || targetId;
      saveCloudCfg({
        token: token, gistId: gid,
        lastSync: Date.now(), lastHash: built.hash, lastCount: built.count, lastErr: ''
      });
      markExport();
      cloudBusy = false;
      try { localStorage.removeItem(LOCK_KEY); } catch (e) {}
      return { ok: true, gistId: gid, count: built.count, bytes: built.payload.length, at: Date.now() };
    }).catch(function (err) {
      var msg = (err && err.message) || '云端备份失败';
      saveCloudCfg({ lastErr: msg });
      cloudBusy = false;
      try { localStorage.removeItem(LOCK_KEY); } catch (e) {}
      return { ok: false, err: msg };
    });
  }

  function cloudRestore(opts) {
    opts = opts || {};
    var cfg = cloudCfg();
    var token = (opts.token !== undefined ? opts.token : cfg.token || '').trim();
    if (!token) return Promise.resolve({ ok: false, err: '请先填入 GitHub Token' });
    var targetId = (opts.gistId !== undefined ? opts.gistId : cfg.gistId || '').trim();

    var p = targetId
      ? Promise.resolve(targetId)
      : cloudFindGist(token).then(function (found) {
          if (!found) throw new Error('你的账号下还没找到易术堂云端备份，请先备份一次');
          return found;
        });

    return p.then(function (gid) {
      return ghReq(token, '/gists/' + encodeURIComponent(gid), 'GET').then(function (res) {
        var f = res && res.files && res.files[GIST_FILE];
        if (!f) throw new Error('该 Gist 中没有找到 ' + GIST_FILE);
        var getTxt = (f.truncated && f.raw_url)
          ? fetch(f.raw_url).then(function (r) { return r.text(); })
          : Promise.resolve(f.content || '');
        return getTxt.then(function (raw) {
          var obj = null;
          try { obj = JSON.parse(raw); } catch (e) {}
          if (!obj || obj.t !== 'yishutang-backup' || !obj.data || typeof obj.data !== 'object') {
            throw new Error('云端备份文件内容格式异常');
          }
          saveCloudCfg({ token: token, gistId: gid, lastErr: '' });
          return { ok: true, gistId: gid, raw: raw, obj: obj, count: Object.keys(obj.data).length, at: obj.at || (res.updated_at || '') };
        });
      });
    }).catch(function (err) {
      return { ok: false, err: (err && err.message) || '读取云端备份失败' };
    });
  }

  function cloudMaybe() {
    var cfg = cloudCfg();
    if (!cfg.enabled || !cfg.token) return Promise.resolve({ ok: false, skipped: true });
    return cloudBackup({ force: false });
  }

  // 启动 3 秒后静默检查一次自动云备份，之后每 5 分钟检查一次（未到间隔则直接跳过零请求）
  ready.then(function () {
    setTimeout(cloudMaybe, 3000);
    setInterval(cloudMaybe, 300000);
  });
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'hidden') cloudMaybe();
  });

  window.YG = {
    nudge: nudge, ready: ready, snapshot: snapshot, restore: restore,
    markExport: markExport, lastExport: lastExport,
    cloudCfg: cloudCfg, saveCloudCfg: saveCloudCfg,
    cloudBackup: cloudBackup, cloudRestore: cloudRestore, cloudMaybe: cloudMaybe
  };
})();
