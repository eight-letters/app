/* 옛 v2 시안의 서비스 워커를 정리한다. v2 디자인은 정식 버전(/app/)이 되었다.
   v2 를 열어 본 기기가 이 파일을 받으면: v2 가 담아 둔 파일을 지우고, 스스로 등록을 풀고, 열려 있는 화면을 정식 주소로 보낸다.
   저장한 사람 목록은 건드리지 않는다 (정식 버전과 같은 저장 공간을 쓴다). */
self.addEventListener('install', function () { self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('eight-v2app-') === 0; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.registration.unregister(); }).then(function () {
    return self.clients.matchAll({ type: 'window' });
  }).then(function (list) {
    list.forEach(function (c) { if (c.navigate) c.navigate(new URL('../', self.location.href).href).catch(function () {}); });
  }));
});
