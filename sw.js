/* 여덟 글자 앱: 오프라인용 서비스 워커.
   앱 파일을 기기에 담아 두고, 인터넷이 있으면 새 파일을 받아 다음에 열 때 쓴다.
   파일을 고쳐서 내보낼 때는 VERSION 을 올린다.
   화면 글자가 든 글꼴(a.woff2)은 처음부터 담아 두어 오프라인에서도 명조로 보인다. 이름용 b1~b4 는 쓰일 때 담긴다. */
var VERSION = 'eight-app-v11';
var FILES = ['./', 'index.html', 'css/app.css', 'css/fonts.css', 'fonts/a.woff2', 'js/saju.js', 'js/texts.js', 'js/fortune.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-180.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('eight-app-') === 0 && k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
// 인터넷에서 먼저 받고, 안 되면 담아 둔 것을 쓴다. 받은 것은 담아 둔다.
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(fetch(req).then(function (res) {
    if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
    return res;
  }).catch(function () {
    return caches.match(req, { ignoreSearch: true }).then(function (hit) { return hit || caches.match('index.html'); });
  }));
});
