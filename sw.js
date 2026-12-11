const CACHE = 'mingli-home-v95-fucheng-life';
const ASSETS = ['./', './index.html', './view.html', './manifest.json',
                './icon180.png', './icon192.png', './icon512.png',
                './backup.html', './check.html', './guard.js', './notebook.html', './notes.js', './reader.js',
                './luopan/', './luopan/index.html', './luopan/style.css', './luopan/data.js', './luopan/plate-data.js', './luopan/dial.js', './luopan/model.js', './luopan/degree-memory.js', './luopan/guides.js', './luopan/app.js',
                './jingang/', './jingang/index.html', './jingang/style.css', './jingang/data.js', './jingang/diagrams.js', './jingang/app.js',
                './yishi/', './yishi/index.html', './yishi/style.css', './yishi/data.js', './yishi/tcm_data.js', './yishi/tools_data.js', './yishi/visuals.js', './yishi/atlas-data.js', './yishi/app.js',
                './mianyang/', './mianyang/index.html', './mianyang/style.css', './mianyang/geo_data.js', './mianyang/data.js', './mianyang/app.js', './mianyang/sources.html', './mianyang/style.css?v=92', './mianyang/geo_data.js?v=92', './mianyang/data.js?v=92', './mianyang/app.js?v=92', './mianyang/app.js?v=93', './mianyang/osm-vectors.json', './mianyang/style.css?v=94', './mianyang/geo_data.js?v=94', './mianyang/data.js?v=94', './mianyang/app.js?v=94', './mianyang/app.js?v=95'];

self.addEventListener('install', e => {
  // ⚠️ addAll 必须兜底：任何一个资源取不到都会让 install 失败，
  //    浏览器随后反复重试安装，是无限刷新的另一条可能路径（其余几个站早已加了 catch）。
  e.waitUntil(
    caches.open(CACHE)
      .then(c => c.addAll(ASSETS)).catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k.startsWith('mingli-home-') && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 网络优先:总是先取最新,失败(离线)才回退缓存
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request)
      .then(res => {
        const copy = res.clone();
        caches.open(CACHE).then(c => c.put(e.request, copy)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});
