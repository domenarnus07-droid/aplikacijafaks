// © 2026 Domen Arnuš. Vse pravice pridržane.
// ── StudyOS Service Worker ────────────────────────────────────────────────────
// Stran vedno pride sveža s strežnika, shranjena kopija je samo za delo brez interneta.
// Datoteke v /assets imajo v imenu odtis vsebine, zato se nikoli ne spremenijo.
const CACHE = 'studyos-v2'

// ── Install: takoj prevzemi nadzor ───────────────────────────────────────────
self.addEventListener('install', e => {
  // Nova različica počaka na gumb "Posodobi zdaj", da se stran ne osveži sredi pisanja
  e.waitUntil(caches.open(CACHE).then(c => c.add('/')))
})

// ── Activate: počisti stare cache-e ──────────────────────────────────────────
self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(
        ks.filter(k => k !== CACHE).map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())  // Takoj prevzami vse odprte zavihke
  )
})

// ── Message ───────────────────────────────────────────────────────────────────
self.addEventListener('message', e => {
  if (e.data?.type === 'SKIP_WAITING') self.skipWaiting()
  if (e.data?.type === 'GET_VERSION')  e.source?.postMessage({ type: 'VERSION', version: CACHE })
})

// ── Fetch ─────────────────────────────────────────────────────────────────────
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return

  const url = new URL(e.request.url)

  // 1. API klici → vedno omrežje, nikoli cache
  if (url.pathname.startsWith('/api/')) {
    e.respondWith(
      fetch(e.request).catch(() =>
        new Response(JSON.stringify({ napaka: 'Offline' }), {
          headers: { 'Content-Type': 'application/json' },
          status: 503,
        })
      )
    )
    return
  }

  if (url.origin !== self.location.origin) return

  // 2. Datoteke z odtisom v imenu: najprej shranjena kopija
  if (url.pathname.startsWith('/assets/')) {
    e.respondWith(caches.open(CACHE).then(async c => {
      const shranjeno = await c.match(e.request)
      if (shranjeno) return shranjeno
      const r = await fetch(e.request)
      if (r.ok) c.put(e.request, r.clone())
      return r
    }))
    return
  }

  // 3. Stran: najprej strežnik, brez interneta zadnja shranjena kopija
  e.respondWith(
    fetch(e.request).then(r => {
      if (r.ok && e.request.mode === 'navigate') { const k = r.clone(); caches.open(CACHE).then(c => c.put('/', k)) }
      return r
    }).catch(async () => (e.request.mode === 'navigate' ? await caches.match('/') : await caches.match(e.request)) || new Response('Ni povezave', { status: 503 }))
  )
})

self.addEventListener('notificationclick', e => {
  e.notification.close()
  const url = e.notification.data?.url || '/'
  e.waitUntil(
    clients.matchAll({ type: 'window' }).then(cs => {
      const c = cs.find(x => x.focus)
      if (c) { c.focus(); c.navigate(url) } else clients.openWindow(url)
    })
  )
})
