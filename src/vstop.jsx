// © 2026 Domen Arnuš. Vse pravice pridržane.
// Menjava strani: stari list se obrne kot v zvezku, ob naslovu pa svinčnik nariše skico strani.
import { useLayoutEffect, useRef } from 'react'
import { mirno, SVINCNIK } from './animacije.jsx'

// smer 1: naslednja stran (list se obrne v levo), -1: prejšnja
export function obrniList(smer) {
  if (mirno() || document.hidden) return
  const stran = document.querySelector('.glavna-vsebina > .stran-animacija')
  const list = stran?.querySelector('.danes-list, .postavitev-list, .zapiski-okvir')
  const r = list?.getBoundingClientRect(), vrh = document.querySelector('.glava')?.getBoundingClientRect().bottom || 0
  document.querySelector('.list-obrat')?.remove()
  if (!r || r.bottom < vrh + 40 || r.top > innerHeight - 40) return
  const okno = document.createElement('div'), papir = document.createElement('div'), senca = document.createElement('i')
  okno.className = 'list-obrat'; okno.inert = true; okno.setAttribute('aria-hidden', 'true')
  papir.className = 'list-papir'
  const zgoraj = Math.max(r.top, vrh)
  Object.assign(papir.style, { left: `${r.left}px`, top: `${zgoraj}px`, width: `${r.width}px`, height: `${Math.min(r.bottom, innerHeight + 40) - zgoraj}px`, transformOrigin: smer > 0 ? '0 40%' : '100% 40%' })
  const dvojnik = list.cloneNode(true)
  Object.assign(dvojnik.style, { margin: `${r.top - zgoraj}px 0 0`, width: '100%', maxWidth: 'none', height: `${r.height}px`, boxShadow: 'none' })
  let v = dvojnik
  for (let p = list.parentElement; p; p = p.parentElement) {
    const o = p.cloneNode(false); o.style.display = 'contents'; o.dataset.tiho = ''; o.append(v); v = o
    if (p === stran) break
  }
  papir.append(v, senca); okno.append(papir); stran.parentNode.append(okno)
  const T = 680, kot = k => `perspective(3000px) rotateY(${-smer * k}deg) skewY(${-smer * Math.sin(k / 92 * Math.PI) * 2.2}deg)`
  papir.animate([0, 14, 34, 60, 80, 92].map((k, i, a) => ({ transform: kot(k), opacity: i === a.length - 1 ? 0 : 1 })), { duration: T, easing: 'cubic-bezier(.5,.08,.4,1)', fill: 'both' }).finished.catch(() => {}).then(() => okno.remove())
  senca.animate([{ opacity: 0 }, { opacity: 1 }], { duration: T * .8, fill: 'both' })
}

const SKICE = {
  danes: ['M44 17a13 13 0 1 1-.1 0', 'M44 4v6', 'M61 13l-4 4', 'M27 13l4 4', 'M69 30h-6', 'M19 30h6', 'M8 51c12-4 22 3 34 0s24-3 38 0'],
  naloge: ['M27 11h34v41H27z', 'M37 11c0-7 14-7 14 0', 'M33 23l3 3 5-6', 'M46 23h9', 'M33 34l3 3 5-6', 'M46 34h9', 'M34 45h20'],
  urnik: ['M44 7a21 21 0 1 1-.1 0', 'M44 15v13l10 6', 'M44 7v4', 'M65 28h-4', 'M44 49v-4', 'M23 28h4'],
  izpiti: ['M44 8L12 22l32 14 32-14z', 'M26 29v13c8 8 28 8 36 0V29', 'M76 22v17', 'M73 46l3-7 3 7z'],
  ocene: ['M44 4l7.2 15 16.4 2.1-12 11.4 3 16.3L44 41l-14.6 7.8 3-16.3-12-11.4L36.800 19z', 'M12 53c20-3 42-3 64 0'],
  kviz: ['M18 15l24-7 10 35-24 7z', 'M50 12l22 7-10 32-12-4', 'M29 23c0-7 10-7 9 0-1 4-4 4-3 8', 'M36 37v1'],
  koledar: ['M19 11h50v39H19z', 'M19 22h50', 'M32 5v11', 'M56 5v11', 'M29 31h5', 'M42 31h5', 'M55 31h5', 'M29 41h5', 'M43 40l4 4 8-9'],
  semester: ['M6 48c15 0 13-18 27-18s13 13 24 9 8-14 15-22', 'M72 17V4', 'M72 5l12 4-12 5'],
  projekti: ['M34 35c-13-10-5-30 10-30s23 20 10 30c-2 2-2 4-2 7H36c0-3 0-5-2-7z', 'M37 47h14', 'M40 52h8', 'M44 40V26l-5-5', 'M44 26l5-5'],
  pregled: ['M14 6v43h62', 'M22 40l13-13 10 8 22-23', 'M57 11h10v10'],
  statistike: ['M12 50h64', 'M20 50V32h10v18', 'M39 50V20h10v30', 'M58 50V7h10v43'],
  navade: ['M44 3c2 11 17 15 17 30a17 17 0 0 1-34 1c0-8 5-11 6-18 5 3 7 7 7 11 4-7 6-14 4-24z', 'M44 51c-7-2-8-9 0-16 8 7 7 14 0 16z'],
  dosezki: ['M30 6h28v15a14 14 0 0 1-28 0z', 'M30 10H19c0 10 4 14 12 15', 'M58 10h11c0 10-4 14-12 15', 'M44 35v9', 'M32 50h24'],
  nastavitve: ['M14 14h20', 'M42 14h32', 'M38 10a4 4 0 1 1-.1 0', 'M14 28h36', 'M58 28h16', 'M54 24a4 4 0 1 1-.1 0', 'M14 42h12', 'M34 42h40', 'M30 38a4 4 0 1 1-.1 0'],
  bralnik: ['M44 13C36 7 24 7 13 10v36c11-3 23-3 31 3 8-6 20-6 31-3V10C64 7 52 7 44 13z', 'M44 13v36', 'M21 20c5-1 10-1 15 1', 'M21 30c5-1 10-1 15 1', 'M52 21c5-2 10-2 15-1', 'M52 31c5-2 10-2 15-1'],
  vzorec: ['M44 19a9 9 0 1 1-.1 0', 'M36 24L22 15', 'M16 7a6 6 0 1 1-.1 0', 'M52 24l14-9', 'M72 7a6 6 0 1 1-.1 0', 'M44 37v6', 'M34 44h20v9H34z'],
  zapiski: ['M23 5h42v46H23z', 'M31 5v46', 'M38 17h19', 'M38 26h19', 'M38 35h12', 'M19 13h8', 'M19 28h8', 'M19 43h8'],
}

// Skica se nariše ob vsakem odprtju strani, svinčnik potuje po črti
export function Skica({ ime }) {
  const okvir = useRef(null), crte = SKICE[ime]
  useLayoutEffect(() => {
    const el = okvir.current
    if (!el || mirno() || document.hidden || el.closest('[data-tiho]')) return
    const poti = [...el.querySelectorAll('.skica-crte path')], dolzine = poti.map(p => p.getTotalLength())
    const vse = dolzine.reduce((a, b) => a + b, 0), PRESKOK = 9, skupaj = vse + PRESKOK * poti.length, T = 950, ZAMIK = 260
    const koraki = [], teko = []
    let pred = 0
    poti.forEach((p, i) => {
      const L = dolzine[i]
      p.style.strokeDasharray = L
      teko.push(p.animate([{ strokeDashoffset: L }, { strokeDashoffset: 0 }], { duration: L / skupaj * T, delay: ZAMIK + pred / skupaj * T, fill: 'both' }))
      const n = Math.max(1, Math.round(L / 9))
      for (let k = 0; k <= n; k++) { const t = p.getPointAtLength(L * k / n); koraki.push({ transform: `translate(${t.x}px, ${t.y}px)`, opacity: 1, offset: (pred + L * k / n) / skupaj }) }
      pred += L + PRESKOK
    })
    const zadnji = koraki.at(-1)
    koraki.push({ transform: `${zadnji.transform} translate(46px, 26px)`, opacity: 0, offset: 1 })
    teko.push(el.querySelector('b').animate(koraki, { duration: T * 1.08, delay: ZAMIK, fill: 'backwards' }))
    return () => teko.forEach(a => a.cancel())
  }, [ime])
  if (!crte) return null
  return (
    <span className="skica" ref={okvir} aria-hidden="true">
      <svg className="skica-crte" width="88" height="56" viewBox="0 0 88 56">{crte.map(d => <path key={d} d={d} />)}</svg>
      <b dangerouslySetInnerHTML={{ __html: SVINCNIK }} />
    </span>
  )
}

// ── Danes in Urnik: današnje ure poletijo s časovnice v svoj stolpec in nazaj ──
let vZraku = null
export function poberiUre(iz, v) {
  vZraku = null
  if (mirno() || document.hidden || !((iz === 'danes' && v === 'urnik') || (iz === 'urnik' && v === 'danes'))) return false
  const mesta = new Map()
  for (const el of document.querySelectorAll('.stran-animacija [data-ura]')) {
    if (iz === 'urnik' && el.dataset.dan !== String((new Date().getDay() + 6) % 7)) continue
    const r = el.getBoundingClientRect()
    if (r.bottom > 0 && r.top < innerHeight) mesta.set(el.dataset.ura, r)
  }
  if (!mesta.size) return false
  vZraku = { mesta, ob: performance.now() }
  return true
}
export function useLetUr(okvir, ure) {
  useLayoutEffect(() => {
    if (!vZraku || !okvir.current) return
    if (performance.now() - vZraku.ob > 1500) { vZraku = null; return }
    const moje = [...okvir.current.querySelectorAll('[data-ura]')].filter(el => vZraku.mesta.has(el.dataset.ura))
    if (!moje.length) return
    const { mesta } = vZraku, pas = okvir.current.closest('.danes-glava'), ovoj = okvir.current.closest('.urnik-ovoj')
    vZraku = null
    if (pas) { pas.style.position = 'relative'; pas.style.zIndex = 3 }
    if (ovoj) { ovoj.style.overflow = 'visible'; okvir.current.style.animation = 'none' }
    const teko = moje.map((el, i) => {
      el.style.animation = 'none'
      const a = mesta.get(el.dataset.ura), b = el.getBoundingClientRect()
      el.style.transformOrigin = '0 0'; el.style.zIndex = 6
      const x = a.left - b.left, y = a.top - b.top, sx = a.width / b.width, sy = a.height / b.height
      return el.animate([
        { transform: `translate(${x}px, ${y}px) scale(${sx}, ${sy})` },
        { transform: `translate(${x * .45}px, ${y * .45 - 26}px) rotate(${x > 0 ? -5 : 5}deg) scale(${(sx + 1) / 2}, ${(sy + 1) / 2})`, offset: .5 },
        { transform: 'none' },
      ], { duration: 820, delay: i * 90, easing: 'cubic-bezier(.45,.05,.2,1)', fill: 'backwards' }).finished.catch(() => {}).then(() => { el.style.transformOrigin = el.style.zIndex = '' })
    })
    Promise.all(teko).then(() => { if (pas) pas.style.position = pas.style.zIndex = ''; if (ovoj) ovoj.style.overflow = '' })
  }, [ure])
}

// ── Žig: pade na vrstico, list se strese, odtis ostane ──
const ROCAJ = '<svg width="150" height="170" viewBox="0 0 150 170"><defs><linearGradient id="zl" x2="1"><stop stop-color="#7C4A21"/><stop offset=".45" stop-color="#C98A4B"/><stop offset="1" stop-color="#6B3D1A"/></linearGradient></defs><path d="M55 34a20 20 0 0 1 40 0c0 16-9 22-9 40 0 20 14 26 20 36H44c6-10 20-16 20-36 0-18-9-24-9-40z" fill="url(#zl)"/><rect x="14" y="110" width="122" height="30" rx="6" fill="url(#zl)"/><rect x="18" y="140" width="114" height="12" rx="3" fill="#2B2F3A"/></svg>'
export function udariZig(vrsta, besedilo = 'OPRAVLJENO') {
  if (!vrsta || mirno() || document.hidden) return Promise.resolve()
  const r = vrsta.getBoundingClientRect(), plast = document.createElement('div')
  plast.className = 'zig-plast'; plast.setAttribute('aria-hidden', 'true')
  plast.style.left = `${r.left + r.width * .5}px`; plast.style.top = `${r.top + r.height / 2}px`
  plast.innerHTML = `<span class="zig">${besedilo}</span><b>${ROCAJ}</b>`
  document.body.append(plast)
  const [odtis, rocaj] = plast.children, UDAR = 300
  rocaj.animate([
    { transform: 'translate(-50%, -340px) rotate(16deg) scale(1.5)', opacity: 0, easing: 'cubic-bezier(.6,0,1,.7)' },
    { opacity: 1, offset: .18 },
    { transform: 'translate(-50%, -100%) rotate(-6deg) scale(1.5)', offset: .4 }, { transform: 'translate(-50%, -98%) rotate(-6deg) scale(1.5, 1.42)', offset: .5, easing: 'cubic-bezier(.3,0,.6,1)' },
    { transform: 'translate(-30%, -330px) rotate(10deg) scale(1.5)', opacity: 0 },
  ], { duration: 760, fill: 'both' })
  odtis.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 30, delay: UDAR, fill: 'both' })
  const list = vrsta.closest('.postavitev-list')
  list?.animate([[0, 0], [0, 9], [-5, -4], [4, 3], [-2, -1], [0, 0]].map(([x, y]) => ({ transform: `translate(${x}px, ${y}px)` })), { duration: 300, delay: UDAR })
  return new Promise(ok => setTimeout(() => {
    ok()
    plast.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 260, fill: 'both' }).finished.finally(() => plast.remove())
  }, 1250))
}
