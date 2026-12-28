// © 2026 Domen Arnuš. Vse pravice pridržane.
import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import Deljeno from './pages/Deljeno.jsx'
import './pisave.css'
import './ikone/ikone.css'
import './index.css'
import './videz.css'

// Deljeni zapisek se odpre brez prijave: /z/<povezava>
const deljen = location.pathname.match(/^\/z\/([\w-]+)\/?$/)?.[1]

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    {deljen ? <Deljeno zeton={deljen} /> : <App />}
  </React.StrictMode>
)

// ── Service Worker ────────────────────────────────────────────────────────────
if ('serviceWorker' in navigator && !deljen) {
  window.addEventListener('load', async () => {
    try {
      // Počisti stare SW registracije (preprečuje belo stran ob prvem zagonu)
      const registrations = await navigator.serviceWorker.getRegistrations()
      for (const reg of registrations) {
        // Samo registracije ki so za star SW (ne naš /sw.js)
        if (reg.active && !reg.active.scriptURL.endsWith('/sw.js')) {
          await reg.unregister()
        }
      }

      const reg = await navigator.serviceWorker.register('/sw.js')
      window.__swReg = reg

      // Obvesti o posodobitvi
      function checkWaiting() {
        if (reg.waiting) window.dispatchEvent(new CustomEvent('studyos:sw-update-ready'))
      }
      checkWaiting()

      reg.addEventListener('updatefound', () => {
        const sw = reg.installing
        if (!sw) return
        sw.addEventListener('statechange', () => {
          if (sw.state === 'installed' && navigator.serviceWorker.controller) {
            window.dispatchEvent(new CustomEvent('studyos:sw-update-ready'))
          }
        })
      })

      // Preveri posodobitve vsakih 30 minut
      setInterval(() => reg.update().catch(() => {}), 30 * 60 * 1000)

    } catch (err) {
      console.warn('SW registracija ni uspela:', err)
    }

    // Ko SW prevzame nadzor → reload
    // (ob prvem obisku stare različice ni, zato ni razloga za ponovno nalaganje)
    let refreshing = !navigator.serviceWorker.controller
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (refreshing) return
      refreshing = true
      // sredi dela strani ne prekinemo: naloži se znova, ko zavihek ni viden, ali takoj po kliku na Posodobi
      if (document.hidden || sessionStorage.getItem('studyos-posodobi')) { sessionStorage.removeItem('studyos-posodobi'); return location.reload() }
      document.addEventListener('visibilitychange', () => { if (document.hidden) location.reload() })
    })
  })
}

// ── Nova različica, ko je zavihek že odprt ────────────────────────────────────
// Stare datoteke strani po objavi ne obstajajo več, zato se stran enkrat naloži znova.
window.addEventListener('vite:preloadError', e => {
  if (Date.now() - Number(sessionStorage.getItem('studyos-osvezeno') || 0) < 20000) return
  e.preventDefault()
  sessionStorage.setItem('studyos-osvezeno', Date.now())
  location.reload()
})
const glavna = document.querySelector('script[type=module][src*="/assets/"]')?.getAttribute('src')
if (glavna) document.addEventListener('visibilitychange', async () => {
  if (document.visibilityState !== 'visible') return
  try {
    const html = await (await fetch('/', { cache: 'no-store' })).text()
    if (html.includes('/assets/') && !html.includes(glavna)) window.dispatchEvent(new CustomEvent('studyos:sw-update-ready'))
  } catch {}
})
