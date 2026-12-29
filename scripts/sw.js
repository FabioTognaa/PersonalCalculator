const CACHE = 'pc-__VERSION__'
const FILES = __FILES__

self.addEventListener('install', e => {
  // 'reload' salta la cache HTTP, per non salvare una versione vecchia
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()))
})

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pc-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()))
})

self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return
  // ignoreVary: gli script chiesti in modalità CORS hanno header diversi da quelli salvati
  const key = e.request.mode === 'navigate' ? './' : e.request
  e.respondWith(caches.open(CACHE).then(c => c.match(key, { ignoreVary: true })).then(r => r || fetch(e.request)))
})
