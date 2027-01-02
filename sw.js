const CACHE_NAME = 'coop8-pwa-v4';
const CORE_ASSETS = [
  './',
  './index.html',
  './style.css',
  './manifest.json',
  './auth.js',
  './core.js',
  './dashboard.js',
  './pos.js',
  './inventory.js',
  './shares.js',
  './fixes.js',
  './attendance.js',
  './main.js'
];

// ติดตั้ง Service Worker และเก็บไฟล์หลักไว้ในแคช
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS)).catch(() => {})
  );
  self.skipWaiting();
});

// ล้างแคชเวอร์ชันเก่าเมื่ออัปเดต
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

// ดึงข้อมูลจากเน็ตก่อน (Network First) เพื่อไม่ให้ข้อมูลค้างเป็นของเก่า
self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = event.request.url;
  // ไม่แคชคำขอ API ของ Cloudflare Worker / PromptPay QR
  if (url.includes('workers.dev') || url.includes('promptpay.io')) {
    return;
  }
  event.respondWith(
    fetch(event.request)
      .then((res) => {
        const clone = res.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone)).catch(() => {});
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
