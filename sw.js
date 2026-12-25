const CACHE = 'czasowniki-v16';
const AUDIO = 'czasowniki-audio'; // то же имя в audio/audio.js; не чистится при обновлении
const CORE = ['./', './index.html', './desktop/ui/przyimki.js', './desktop/ui/przyimki.webp', './audio/audio.js', './bez-dzwieku/', './manifest.webmanifest', './manifest-bez-dzwieku.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('czasowniki-') && k !== CACHE && k !== AUDIO).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Сеть в приоритете (чтобы обновления приходили сразу), кэш — если нет интернета
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  // Звук: сначала кэш. Адрес с ?v= меняется вместе с файлом
  if (new URL(e.request.url).pathname.endsWith('.mp3')) {
    e.respondWith(caches.open(AUDIO).then(c => c.match(e.request)).then(m => m || fetch(e.request)));
    return;
  }
  e.respondWith(
    fetch(e.request).then(r => {
      if (r && (r.ok || r.type === 'opaque')) { const copy = r.clone(); caches.open(CACHE).then(c => c.put(e.request, copy)); }
      return r;
    }).catch(() => caches.match(e.request, {ignoreSearch: true}).then(m => m || caches.match('./index.html')))
  );
});
