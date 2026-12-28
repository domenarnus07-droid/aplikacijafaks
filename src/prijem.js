// © 2026 Domen Arnuš. Vse pravice pridržane.
// Prijemanje z miško: prijeta vrstica se nagne in sledi roki, druge se ji umaknejo.
import { flushSync } from 'react-dom'
import { mirno } from './animacije.jsx'

const UMIK = 'transform .22s cubic-bezier(.23,1,.32,1)'

// Izvede spremembo in vse [data-id] zdrsnejo z mesta, kjer jih oko vidi, na novo
export function zdrsni(okvir, sprememba, razen) {
  const vsi = () => [...okvir.querySelectorAll('[data-id]:not(.duh)')]
  const prej = new Map(vsi().map(v => [v.dataset.id, v.getBoundingClientRect()]))
  for (const o of okvir.querySelectorAll('[data-umik]')) { o.style.transition = o.style.transform = ''; delete o.dataset.umik }
  okvir.dataset.tiho = ''
  flushSync(sprememba)
  delete okvir.dataset.tiho
  if (mirno()) return
  for (const v of vsi()) {
    const a = prej.get(v.dataset.id), b = v.getBoundingClientRect()
    if (!a || v.dataset.id === razen || Math.hypot(a.left - b.left, a.top - b.top) < 1) continue
    v.animate([{ transform: `translate(${a.left - b.left}px, ${a.top - b.top}px)` }, { transform: 'none' }], { duration: 300, easing: 'cubic-bezier(.23,1,.32,1)' })
  }
}

// e: pointerdown na okvirju. premik(el, sredina, miska) se kliče med vlečenjem, spust(el, premaknjeno) na koncu.
export function prijemi(e, { vrsta, okvir, nagib = 1.2, zacetek, premik, spust }) {
  const el = e.target.closest(vrsta)
  if (!el || e.button || e.pointerType === 'touch' || e.target.closest('button, input, select, a, textarea')) return
  const x0 = e.clientX, y0 = e.clientY, id = el.dataset.id
  let duh, r, x = x0, y = y0, prejX = x0, kot = 0, drsi = 0, okno
  const postavi = () => { duh.style.transform = `translate(${x - x0}px, ${y - y0}px) rotate(${kot}deg) scale(1.02)` }
  const vleci = m => {
    x = m.clientX; y = m.clientY
    if (!duh) {
      if (Math.hypot(x - x0, y - y0) < 5) return
      r = el.getBoundingClientRect()
      duh = el.cloneNode(true)
      duh.classList.add('duh')
      duh.setAttribute('aria-hidden', 'true')
      Object.assign(duh.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` })
      el.parentNode.append(duh)
      const d = duh.getBoundingClientRect()
      duh.style.left = `${2 * r.left - d.left}px`; duh.style.top = `${2 * r.top - d.top}px`
      el.style.visibility = 'hidden'
      document.documentElement.classList.add('vlecem')
      getSelection()?.removeAllRanges()
      okno = el.parentElement
      while (okno && !(okno.scrollHeight > okno.clientHeight + 4 && /auto|scroll/.test(getComputedStyle(okno).overflowY))) okno = okno.parentElement
      okno ||= document.scrollingElement
      zacetek?.(el, r)
      drsi = requestAnimationFrame(korak)
    }
    m.preventDefault()
    premik(el, r.top + r.height / 2 + y - y0, { x, y })
  }
  // Nagib sledi hitrosti roke, ob robu okna se seznam sam pomika
  const korak = () => {
    const cilj = mirno() ? 0 : Math.max(-3, Math.min(3, (x - prejX) * .25)) + (nagib || 0)
    prejX = x; kot += (cilj - kot) * .16
    postavi()
    const v = y < 70 ? (y - 70) / 6 : y > innerHeight - 60 ? (y - innerHeight + 60) / 6 : 0
    if (v) { const prej = okno.scrollTop; okno.scrollTop += v; if (okno.scrollTop !== prej) premik(el, r.top + r.height / 2 + y - y0, { x, y }) }
    drsi = requestAnimationFrame(korak)
  }
  const konec = (m, preklic) => {
    removeEventListener('pointermove', vleci); removeEventListener('pointerup', gor); removeEventListener('pointercancel', stran); removeEventListener('keydown', tipka, true)
    if (!duh) return
    cancelAnimationFrame(drsi)
    document.documentElement.classList.remove('vlecem')
    const klik = k => { k.stopPropagation(); k.preventDefault() }
    addEventListener('click', klik, { capture: true, once: true }); setTimeout(() => removeEventListener('click', klik, true), 60)
    const od = duh.style.transform
    zdrsni(okvir, () => spust(el, !preklic), id)
    const cilj = [...okvir.querySelectorAll('[data-id]:not(.duh)')].find(v => v.dataset.id === id)
    const pospravi = () => { duh.remove(); el.style.visibility = ''; if (cilj) cilj.style.visibility = '' }
    if (!cilj || mirno()) return pospravi()
    if (cilj !== el) cilj.style.visibility = 'hidden'
    // Duh je lahko med spremembo ostal v starem stolpcu, zato ga vrnemo na dokument istega okvirja
    if (!duh.isConnected) okvir.append(duh)
    const b = cilj.getBoundingClientRect()
    duh.animate([{ transform: od }, { transform: `translate(${b.left - r.left}px, ${b.top - r.top}px)` }], { duration: 260, easing: 'cubic-bezier(.3,1.3,.5,1)', fill: 'both' }).finished.finally(pospravi)
  }
  const gor = m => konec(m, false), stran = m => konec(m, true)
  const tipka = t => { if (t.key === 'Escape') { t.stopPropagation(); konec(t, true) } }
  addEventListener('pointermove', vleci, { passive: false }); addEventListener('pointerup', gor); addEventListener('pointercancel', stran); addEventListener('keydown', tipka, true)
}

// Seznam: vrstice (in naslovi skupin) med starim in novim mestom naredijo prostor
export function prijemiVrsto(e, vrsta, spust) {
  const okvir = e.currentTarget
  let deli, s, t, visina, vrh
  prijemi(e, {
    vrsta, okvir,
    zacetek(el, r) {
      deli = [...okvir.children].filter(d => !d.classList.contains('duh')).map(d => { const b = d.getBoundingClientRect(); return { d, sredina: b.top + b.height / 2 } })
      s = t = deli.findIndex(o => o.d === el)
      const n = deli[s + 1]?.d.getBoundingClientRect().top
      visina = n > r.bottom ? n - r.top : r.height
      vrh = okvir.getBoundingClientRect().top
    },
    premik(el, sredina) {
      const y = sredina - (okvir.getBoundingClientRect().top - vrh)
      let n = s
      deli.forEach((o, i) => { if (i > s && y > o.sredina - 4) n = Math.max(n, i); if (i < s && y < o.sredina + 4) n = Math.min(n, i) })
      if (n === t) return
      t = n
      deli.forEach((o, i) => {
        if (i === s) return
        const d = i > s && i <= t ? -visina : i < s && i >= t ? visina : 0
        if (!d && !o.d.dataset.umik) return
        o.d.dataset.umik = '1'
        o.d.style.transition = UMIK
        o.d.style.transform = d ? `translateY(${d}px)` : ''
      })
    },
    spust(el, ok) {
      if (!ok || t === s) return
      const red = deli.map(o => o.d); red.splice(t, 0, red.splice(s, 1)[0])
      spust(red.map(d => d.dataset.id).filter(Boolean))
    },
  })
}
