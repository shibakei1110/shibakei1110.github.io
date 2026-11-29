// =========================================================
// 授業タイムキーパー Service Worker（GitHub Pages対応）
// 初回アクセス時に必要なファイルを端末へキャッシュし、
// オフライン（機内モード・Wi-Fiなし）でも即座に起動させます。
// =========================================================

const CACHE_NAME = 'class-timekeeper-pwa-v1';

// 相対パスで指定することで GitHub Pages のサブディレクトリ構成でも確実に動作します
const ASSETS_TO_CACHE = [
  './',
  './index.html',
  './manifest.json'
];

// 1. インストール時：必要ファイルをまとめてキャッシュ保存
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS_TO_CACHE))
  );
  // 待機せずすぐに新しいService Workerを有効化
  self.skipWaiting();
});

// 2. アクティベート時：古いバージョンのキャッシュをお掃除
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

// 3. リクエスト時：キャッシュ優先（オフライン完全対応）＋バックグラウンド更新
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      // キャッシュがあれば即座に返す（機内モードでも爆速起動）
      if (cachedResponse) {
        // オンライン時は裏側で最新版を取得してキャッシュを更新
        fetch(event.request)
          .then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, networkResponse.clone());
              });
            }
          })
          .catch(() => {
            // オフライン時は何もしない
          });
        return cachedResponse;
      }

      // キャッシュにない場合はネットワークから取得
      return fetch(event.request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseClone);
            });
          }
          return networkResponse;
        })
        .catch(() => {
          // ページ遷移でオフラインだった場合は index.html を返す
          if (event.request.mode === 'navigate') {
            return caches.match('./index.html');
          }
        });
    })
  );
});