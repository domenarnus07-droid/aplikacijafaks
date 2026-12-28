// © 2026 Domen Arnuš. Vse pravice pridržane.
// Ocene, izpiti, navade, projekti in ostalo, kar strani hranijo v brskalniku, se sproti shranjuje v račun.
// Za vsak ključ si zapomnimo različico na strežniku in odtis zadnje usklajene vrednosti: kar se od
// odtisa razlikuje, je spremenjeno tu; kar ima višjo različico, je spremenjeno na drugi napravi.
import { apiKlic } from './api.js'
import { greVRacun } from './kljuci.js'

const K = 'studyos-sinhro'
const NAJVEC = 1_400_000   // znakov v eni pošiljki, strežnik sprejme 2 MB

const beri = () => { try { return JSON.parse(localStorage.getItem(K)) || {} } catch { return {} } }
const shrani = s => { try { localStorage.setItem(K, JSON.stringify(s)) } catch {} }
const racun = () => localStorage.getItem('studyos-jwt') && localStorage.getItem('studyos-lastnik')
function odtis(v) {
  if (v === null || v === undefined) return ''
  let a = 5381, b = 52711
  for (let i = 0; i < v.length; i++) { const c = v.charCodeAt(i); a = (a * 33) ^ c; b = (b * 31) ^ c }
  return `${v.length}.${(a >>> 0).toString(36)}.${(b >>> 0).toString(36)}`
}

// ── Združevanje, ko je isti podatek spremenjen na dveh napravah ───────────────
const znak = x => x && typeof x === 'object' ? x._id ?? x.id ?? null : null
export function zdruzi(tu, tam, tuVelja) {
  if (Array.isArray(tu) && Array.isArray(tam)) {
    const [prvi, drugi] = tuVelja ? [tu, tam] : [tam, tu]
    const kljuc = x => znak(x) !== null ? `#${znak(x)}` : JSON.stringify(x)
    const ima = new Set(prvi.map(kljuc))
    return [...prvi, ...drugi.filter(x => !ima.has(kljuc(x)))]
  }
  const predmet = x => x && typeof x === 'object' && !Array.isArray(x)
  if (predmet(tu) && predmet(tam)) {
    const r = { ...tam }
    for (const k of Object.keys(tu)) r[k] = k in tam ? zdruzi(tu[k], tam[k], tuVelja) : tu[k]
    return r
  }
  return tuVelja ? tu : tam
}
function zdruziBesedilo(tu, tam, tuVelja) {
  if (tu === null || tam === null) return tu ?? tam
  try { return JSON.stringify(zdruzi(JSON.parse(tu), JSON.parse(tam), tuVelja)) } catch { return tuVelja ? tu : tam }
}

// Strežnikovo vrednost vpiše v brskalnik; vrne true, če se je tu kaj spremenilo
function sprejmi(s, { kljuc, vrednost, razlicica }) {
  if (!greVRacun(kljuc)) return false
  const znano = s[kljuc], tu = localStorage.getItem(kljuc)
  if (znano && znano.r >= razlicica) return false
  const spremenjenoTu = znano ? odtis(tu) !== znano.h : tu !== null
  // na novi napravi so v brskalniku le privzete vrednosti, zato tam velja račun
  const novo = spremenjenoTu ? zdruziBesedilo(tu, vrednost, !!znano) : vrednost
  if (novo !== tu) novo === null ? localStorage.removeItem(kljuc) : localStorage.setItem(kljuc, novo)
  s[kljuc] = { r: razlicica, h: odtis(vrednost) }
  return novo !== tu
}

async function povleci() {
  const kdo = racun(), s0 = beri()
  const d = await apiKlic(`/stanje${s0._cas ? `?po=${s0._cas - 10000}` : ''}`, { signal: AbortSignal.timeout(15000) })
  if (racun() !== kdo) return false
  const s = beri()
  let novo = false
  for (const x of d.stanje) novo = sprejmi(s, x) || novo
  s._cas = d.cas
  shrani(s)
  return novo
}

async function poslji() {
  let novo = false
  for (let krog = 0; krog < 4; krog++) {
    const s = beri(), kdo = racun(), cakajo = []
    for (const k of new Set([...Object.keys(localStorage), ...Object.keys(s)])) {
      if (!greVRacun(k)) continue
      const v = localStorage.getItem(k)
      if (odtis(v) !== (s[k]?.h ?? '')) cakajo.push({ kljuc: k, vrednost: v, razlicica: s[k]?.r || 0 })
    }
    if (!cakajo.length) return novo
    const del = []
    let velikost = 0
    for (const c of cakajo) {
      const n = (c.vrednost?.length || 0) + 100
      if (n > NAJVEC) continue
      if (del.length === 400 || velikost + n > NAJVEC) break
      del.push(c); velikost += n
    }
    if (!del.length) return novo
    const o = await apiKlic('/stanje', { method: 'PUT', body: JSON.stringify({ spremembe: del }), signal: AbortSignal.timeout(20000) })
    if (racun() !== kdo) return novo
    const t = beri(), poslano = new Map(del.map(c => [c.kljuc, c.vrednost]))
    for (const { kljuc, razlicica } of o.shranjeno) t[kljuc] = { r: razlicica, h: odtis(poslano.get(kljuc)) }
    for (const x of o.sporno) {
      if (x.razlicica) novo = sprejmi(t, x) || novo
      else delete t[x.kljuc]
    }
    shrani(t)
  }
  return novo
}

// Med vpisovanjem se podatki pod rokami ne menjajo
const pise = () => /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName || '') || !!document.querySelector('.modal-ozadje')

let tece = null
export function uskladi({ tudiMedPisanjem = false } = {}) {
  if (!racun() || !navigator.onLine) return Promise.resolve(false)
  return tece ??= (async () => {
    let novo = false
    try {
      if (tudiMedPisanjem || !pise()) novo = await povleci()
      novo = await poslji() || novo
      if (novo) window.dispatchEvent(new CustomEvent('studyos:sinhro'))
    } catch {} finally { tece = null }
    return novo
  })()
}

export function zacniSinhro() {
  let ura = 0
  const t = setInterval(() => {
    if (document.hidden || !racun()) return
    // spremembe od tu gredo na strežnik v nekaj sekundah, od drugod se preverijo vsako minuto
    if (++ura % 12 === 0) uskladi()
    else if (!tece && navigator.onLine) tece = poslji().then(n => { if (n) window.dispatchEvent(new CustomEvent('studyos:sinhro')) }).catch(() => {}).finally(() => { tece = null })
  }, 5000)
  const h = () => { document.hidden && racun() ? poslji().catch(() => {}) : uskladi() }
  document.addEventListener('visibilitychange', h)
  window.addEventListener('online', h)
  return () => { clearInterval(t); document.removeEventListener('visibilitychange', h); window.removeEventListener('online', h) }
}
