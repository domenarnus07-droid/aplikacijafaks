// © 2026 Domen Arnuš. Vse pravice pridržane.
// Skupne animacije: svinčnik, ki odkljuka nalogo, zdrs vrstic, štetje številk in let nove ocene.
import { useEffect, useLayoutEffect, useRef } from 'react'
import { flushSync } from 'react-dom'
import { prikaziObvestilo } from './toast.js'

export const mirno = () => matchMedia('(prefers-reduced-motion: reduce)').matches
const tiho = () => mirno() || document.hidden
// Po osvežitvi podatkov se stran izriše znova, vstopne animacije pa se takrat ne ponovijo
const brezVstopa = el => tiho() || !!el?.closest('[data-tiho]')
const NS = 'http://www.w3.org/2000/svg'

export const SVINCNIK = `<svg width="24" height="114" viewBox="0 0 40 190"><path d="M20 0 L9 30 L31 30 Z" fill="#E9C9A0"/><path d="M20 0 L16.6 9.4 L23.4 9.4 Z" fill="#26324C"/><rect x="9" y="30" width="7.4" height="128" fill="#1D4ED8"/><rect x="16.4" y="30" width="7.4" height="128" fill="#3B82F6"/><rect x="23.8" y="30" width="7.2" height="128" fill="#1E40AF"/><rect x="9" y="158" width="22" height="12" fill="#C9D2E2"/><path d="M9 170h22v10a8 8 0 0 1-8 8h-6a8 8 0 0 1-8-8z" fill="#F28B9B"/></svg>`

// Svinčnik prileti, nariše kljukico in prečrta besedilo. Obljuba se izpolni, ko je narisano.
export function narisiKljukico(gumb, besedilo) {
  if (!gumb || tiho()) return Promise.resolve()
  const g = gumb.getBoundingClientRect(), obseg = document.createRange()
  if (!g.width || g.bottom < 0 || g.top > innerHeight) return Promise.resolve()
  let crte = []
  if (besedilo) { obseg.selectNodeContents(besedilo); const meja = besedilo.getBoundingClientRect().right; crte = [...obseg.getClientRects()].filter(r => r.width > 2).slice(0, 3).map(r => ({ x: r.left, y: r.top + r.height * .55, d: Math.min(r.right, meja) - r.left })) }

  const plast = document.createElement('div')
  plast.className = 'svincnik-plast'
  plast.setAttribute('aria-hidden', 'true')
  plast.style.setProperty('--barva', getComputedStyle(gumb).getPropertyValue('--zelena'))
  const s = g.width * 1.25, x0 = g.left + g.width / 2, y0 = g.top + g.height / 2
  const tocke = [[x0 - s * .3, y0], [x0 - s * .06, y0 + s * .26], [x0 + s * .46, y0 - s * .42]]
  const svg = document.createElementNS(NS, 'svg'), kljuka = document.createElementNS(NS, 'path')
  kljuka.setAttribute('d', 'M' + tocke.map(t => t.join(' ')).join('L'))
  kljuka.setAttribute('pathLength', '1')
  svg.append(kljuka); plast.append(svg)
  const potPisala = [[x0 + 70, y0 + 46, 0], [...tocke[0], .16], [...tocke[1], .24], [...tocke[2], .42]]
  const T = 520 + crte.length * 60
  const dolzina = crte.reduce((a, c) => a + c.d, 0) || 1
  let cas = .52
  for (const c of crte) {
    const k = cas + .44 * c.d / dolzina
    const crta = document.createElement('i')
    Object.assign(crta.style, { left: `${c.x}px`, top: `${c.y}px`, width: `${c.d}px` })
    crta.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: (k - cas) * T, delay: cas * T, easing: 'linear', fill: 'both' })
    plast.append(crta)
    potPisala.push([c.x, c.y, cas], [c.x + c.d, c.y, k])
    cas = k + .02
  }
  const pisalo = document.createElement('b')
  pisalo.innerHTML = SVINCNIK
  plast.append(pisalo)
  document.body.append(plast)
  kljuka.animate([{ strokeDashoffset: 1 }, { strokeDashoffset: 0 }], { duration: T * .26, delay: T * .16, easing: 'linear', fill: 'both' })
  const zadnji = potPisala.at(-1)[2]
  pisalo.animate(potPisala.map(([x, y, k], i) => ({ transform: `translate(${x}px, ${y}px)`, opacity: i ? 1 : 0, offset: k / zadnji })), { duration: T * zadnji, fill: 'both' })
  return new Promise(r => setTimeout(() => {
    r()
    requestAnimationFrame(() => plast.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 160, fill: 'both' }).finished.finally(() => plast.remove()))
  }, T))
}

// Vrstice z data-id po vsaki spremembi zdrsnejo na novo mesto
export function useZdrs(okvir) {
  const mesta = useRef(new Map())
  useLayoutEffect(() => {
    const el = okvir.current
    if (!el) { mesta.current.clear(); return }
    const nova = new Map(), vrste = [...el.querySelectorAll('[data-id]')]
    for (const v of vrste) nova.set(v.dataset.id, v.offsetTop)
    if (mesta.current.size && vrste.length < 120 && !tiho() && !('tiho' in el.dataset)) for (const v of vrste) {
      const prej = mesta.current.get(v.dataset.id), d = prej - v.offsetTop
      if (prej !== undefined && Math.abs(d) > 1) v.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.23,1,.32,1)' })
    }
    mesta.current = nova
  })
}

// Številka se odšteje do prave vrednosti: "8,50", "3/5", "40 %"
export function Stej({ v, zamik = 0 }) {
  const el = useRef(null), prej = useRef(null)
  const besedilo = String(v)
  useEffect(() => {
    const m = besedilo.match(/\d+(?:,\d+)?/), cilj = m ? parseFloat(m[0].replace(',', '.')) : 0, od = prej.current ?? 0, prvic = prej.current === null
    prej.current = cilj
    if (!m || od === cilj || (prvic ? brezVstopa(el.current) : tiho())) return
    const mest = (m[0].split(',')[1] || '').length, zapisi = x => { if (el.current) el.current.textContent = besedilo.replace(m[0], x.toFixed(mest).replace('.', ',')) }
    let f = 0
    const t0 = performance.now() + zamik, T = Math.min(900, 380 + Math.abs(cilj - od) * 14 + mest * 200)
    const korak = t => { const k = Math.min(1, Math.max(0, (t - t0) / T)); zapisi(od + (cilj - od) * (1 - (1 - k) ** 4)); if (k < 1) f = requestAnimationFrame(korak) }
    zapisi(od)
    f = requestAnimationFrame(korak)
    return () => { cancelAnimationFrame(f); if (el.current) el.current.textContent = besedilo }
  }, [besedilo, zamik])
  return <span ref={el}>{besedilo}</span>
}

// Povprečje na kolescih kot števec: spremenjena števka se zavrti na novo
export function Kolesca({ v }) {
  return (
    <span className="kolesca" role="text" aria-label={v}>
      {[...v].map((c, i) => /\d/.test(c)
        ? <span key={v.length - i} aria-hidden="true"><i style={{ transform: `translateY(${-c * 10}%)`, transitionDelay: `${i * 70}ms` }}>{[...'0123456789'].map(n => <b key={n}>{n}</b>)}</i></span>
        : <span key={`z${v.length - i}`} aria-hidden="true">{c}</span>)}
    </span>
  )
}

// Ocena odleti iz obrazca v vrstico predmeta. Obljuba se izpolni, ko pristane.
export function poletiOcena(vrednost, od, cilj, barva) {
  if (!od || !cilj || tiho()) return Promise.resolve()
  const a = od.getBoundingClientRect(), b = cilj.getBoundingClientRect(), k = document.createElement('div')
  if (b.bottom < 0 || b.top > innerHeight) return Promise.resolve()
  k.className = 'leteca-ocena'
  k.textContent = vrednost
  k.style.color = barva
  document.body.append(k)
  const x1 = a.left + 20, y1 = a.top + a.height / 2, x2 = b.left + 6, y2 = b.top + b.height / 2, dx = x2 - x1, dy = y2 - y1
  const koraki = Array.from({ length: 13 }, (_, i) => { const t = i / 12, e = t * t * (3 - 2 * t); return { transform: `translate(${x1 + dx * e}px, ${y1 + dy * e - Math.sin(Math.PI * t) * 130}px) translate(-50%, -50%) rotate(${(1 - t) * -14}deg) scale(${t < .15 ? .5 + t * 5.6 : 1.34 - (t - .15) * 1.2})` } })
  cilj.style.opacity = 0
  return k.animate(koraki, { duration: 680, easing: 'linear' }).finished.catch(() => {}).then(() => {
    k.remove(); cilj.style.opacity = ''
    cilj.animate([{ transform: 'scale(1.7)' }, { transform: 'scale(.9)', offset: .55 }, { transform: 'none' }], { duration: 300, easing: 'ease-out' })
    cilj.closest('.ocene-vrsta')?.animate([{ backgroundColor: `color-mix(in srgb, ${barva} 20%, transparent)` }, { backgroundColor: 'transparent' }], { duration: 900, easing: 'ease-out' })
  })
}

// Danes je vse opravljeno: po črti dneva steče luč od začetka do konca
export function dopolniDan(naloge, pravkar) {
  const d = new Date(), danes = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
  const danasnja = n => n.rok && n.rok.slice(0, 10) <= danes
  const ta = naloge.find(n => n._id === pravkar)
  if (!ta || !danasnja(ta) || naloge.some(n => n._id !== pravkar && danasnja(n) && !n.opravljeno)) return
  prikaziObvestilo('Danes je vse opravljeno.', 'uspeh')
  const crta = document.querySelector('.cas-bloki') || document.querySelector('.crta-dneva')
  if (!crta || mirno()) return
  const luc = document.createElement('div'), T = 1500, w = crta.clientWidth
  luc.className = 'dan-luc'
  luc.innerHTML = '<i></i><b></b>'
  crta.append(luc)
  luc.firstChild.animate([{ transform: 'scaleX(0)' }, { transform: 'none' }], { duration: T, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' })
  luc.lastChild.animate([{ transform: 'translateX(0)', opacity: 0 }, { opacity: 1, offset: .08 }, { opacity: 1, offset: .92 }, { transform: `translateX(${w}px)`, opacity: 0 }], { duration: T, easing: 'cubic-bezier(.45,0,.3,1)', fill: 'both' })
  for (const u of crta.querySelectorAll(':scope > button')) u.animate([{ transform: 'none' }, { transform: 'translateY(-5px)', offset: .4 }, { transform: 'none' }], { duration: 480, delay: T * (.18 + .62 * u.offsetLeft / w), easing: 'ease-in-out' })
  luc.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 700, delay: T + 900, fill: 'forwards' }).finished.finally(() => luc.remove())
}

// Tabla kot na letališču: znak se prevrača, dokler ne pride do pravega
function Loputa({ c, zamik }) {
  const el = useRef(null), zdaj = useRef(' ')
  useEffect(() => {
    const [gor, dol, list] = el.current.children
    const daj = (kje, znak) => { kje.dataset.c = znak }
    const od = zdaj.current, pot = []
    if ((od === ' ' ? brezVstopa(el.current) : tiho()) || !/\d/.test(c)) { zdaj.current = c; daj(gor, c); daj(dol, c); daj(list, c); return }
    for (let n = /\d/.test(od) ? +od : (+c + 5) % 10; n !== +c;) { n = (n + 1) % 10; pot.push(String(n)) }
    if (od === ' ') { daj(gor, ' '); daj(dol, ' '); daj(list, ' ') }
    let ziv = true, a = null, t = setTimeout(function obrni() {
      const znak = pot.shift()
      if (!ziv || znak === undefined) return
      const prej = zdaj.current, T = pot.length > 1 ? 62 : pot.length ? 95 : 150
      zdaj.current = znak
      list.className = 'list'; daj(list, prej); daj(gor, znak); daj(dol, prej)
      a = list.animate([{ transform: 'rotateX(0)' }, { transform: 'rotateX(-90deg)' }], { duration: T, easing: 'ease-in' })
      a.onfinish = () => {
        list.className = 'list spodaj'; daj(list, znak)
        a = list.animate([{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(0)' }], { duration: T, easing: pot.length ? 'ease-out' : 'cubic-bezier(.3,1.6,.5,1)' })
        a.onfinish = () => { daj(dol, znak); obrni() }
      }
    }, zamik)
    return () => { ziv = false; clearTimeout(t); a?.cancel(); zdaj.current = c; daj(gor, c); daj(dol, c); list.className = 'list'; daj(list, c) }
  }, [c, zamik])
  return <span ref={el} className="loputa"><i className="gor" /><i className="dol" /><i className="list" /></span>
}
export function Tabla({ v, zamik = 0, className = '' }) {
  return <span className={`tabla ${className}`} role="text" aria-label={v}>{[...String(v)].map((c, i, vsi) => <Loputa key={vsi.length - i} c={c} zamik={zamik + i * 90} />)}</span>
}

// Vrstica seznama se razpre v zapisek (in ob vrnitvi zapre nazaj vanjo)
export function razpri(vrsta, okvir, sprememba, nazaj) {
  const koren = document.documentElement
  if (!document.startViewTransition || !okvir || mirno() || koren.dataset.zapisek) { sprememba(); return }
  const o = okvir.getBoundingClientRect(), izrez = r => r
    ? `inset(${Math.max(0, r.top - o.top)}px ${Math.max(0, o.right - Math.max(r.right, o.left))}px ${Math.max(0, o.bottom - r.bottom)}px ${Math.max(0, r.left - o.left)}px round 12px)`
    : 'inset(45% 30% 45% 30% round 12px)'
  okvir.style.viewTransitionName = 'zapisek'
  koren.dataset.zapisek = nazaj ? 'nazaj' : 'naprej'
  const prej = nazaj ? null : izrez(vrsta?.getBoundingClientRect())
  const prehod = document.startViewTransition(() => flushSync(sprememba))
  prehod.ready.then(() => {
    const majhen = prej || izrez(nazaj()?.getBoundingClientRect()), cel = 'inset(0px 0px 0px 0px round 0px)'
    koren.animate({ clipPath: nazaj ? [cel, majhen] : [majhen, cel], opacity: nazaj ? [1, 1, 0] : [1, 1] }, { duration: 420, easing: 'cubic-bezier(.32,.72,0,1)', fill: 'both', pseudoElement: `::view-transition-${nazaj ? 'old' : 'new'}(zapisek)` })
  }).catch(() => {})
  prehod.finished.finally(() => { delete koren.dataset.zapisek; okvir.style.viewTransitionName = '' })
}
