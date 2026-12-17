const CACHE_NAME = 'kouhyar-fund-v17-full-cloud-sync';

const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './bg-music.m4a'
];

// نصب سرویس‌ورکر و کش کردن فایل‌های اصلی
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return Promise.allSettled(
        CORE_ASSETS.map((url) =>
          cache.add(url).catch((err) => {
            console.warn('[SW] Precache skipped:', url, err);
          })
        )
      );
    }).then(() => self.skipWaiting())
  );
});

// فعال‌سازی و پاکسازی کش‌های قدیمی جهت دریافت فوری نسخه جدید
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => self.clients.claim())
  );
});

// دریافت درخواست‌ها با استراتژی Network-First برای همگام‌سازی لحظه‌ای ابری
self.addEventListener('fetch', (event) => {
  const request = event.request;

  // فقط درخواست‌های GET را مدیریت می‌کنیم
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // عدم کش کردن درخواست‌های خارجی/API جهت تضمین همگام‌سازی لحظه‌ای (Cloud Sync)
  if (url.origin !== self.location.origin) {
    return;
  }

  // برای صفحات HTML و ناوبری: ابتدا شبکه، سپس کش
  if (request.mode === 'navigate' || request.headers.get('accept')?.includes('text/html')) {
    event.respondWith(
      fetch(request)
        .then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseClone = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
          }
          return networkResponse;
        })
        .catch(() => caches.match(request).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // برای سایر فایل‌های داخلی (مانند صدا، آیکون، مانیفست): ابتدا شبکه و در صورت آفلاین کش
  event.respondWith(
    fetch(request)
      .then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
        }
        return networkResponse;
      })
      .catch(() => caches.match(request))
  );
});

// پشتیبانی از پیام بروزرسانی فوری از سمت صفحه
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
