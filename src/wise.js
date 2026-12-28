// © 2026 Domen Arnuš. Vse pravice pridržane.
// Wise Timetable v brskalniku. Z računom ure hrani strežnik, gost jih ima v svojem brskalniku.
import { apiKlic, shraniUreWise } from './api.js'

const GOST = 'studyos-wise-gost', SVEZE = 6 * 3600e3
const beri = k => { try { return JSON.parse(localStorage.getItem(k)) } catch { return null } }
const jeGost = () => !localStorage.getItem('studyos-jwt')
const klic = (pot, method = 'GET', telo) => apiKlic(`/povezave${pot}`, { method, signal: AbortSignal.timeout(45000), ...(telo && { body: JSON.stringify(telo) }) })
const danes = () => new Date().toLocaleDateString('sv-SE')
const stanje = g => ({ wise: { povezan: !!g, ur: g?.zadnje?.filter(d => d >= danes()).length || 0, ime: g?.telo.ime || '', osvezeno: g?.osvezeno, napaka: '' } })

async function uvoziGost(telo) {
  const { ure } = await klic('/wise/gost', 'POST', { ...telo, predmeti: beri('studyos-predmeti') || [] })
  const g = { telo, osvezeno: new Date().toISOString(), zadnje: ure.map(u => u.datum) }
  localStorage.setItem(GOST, JSON.stringify(g))
  shraniUreWise(ure)
  return stanje(g)
}

export async function wise(pot, method = 'GET', telo) {
  if (!jeGost() || pot.startsWith('/wise/izbira')) return klic(pot, method, telo)
  if (method === 'PUT') return uvoziGost(telo)
  const g = beri(GOST)
  if (method === 'POST' && g) return uvoziGost(g.telo)
  if (method === 'DELETE') { localStorage.removeItem(GOST); shraniUreWise([]); return stanje(null) }
  return stanje(g)
}

// Povezava, ki nastavi urnik: /?urnik=feri~50~ITK 1 VS~ITK 1 VS RV - 1. sk~...
function izNaslova() {
  const v = new URLSearchParams(location.search).get('urnik')
  if (!v) return null
  history.replaceState(history.state, '', location.pathname + location.hash)
  const [sola, id, glavna, ...izbrane] = v.split('~')
  return id && glavna ? { sola, skupine: [id], glavna, izbrane, ime: [glavna, ...izbrane.map(s => s.replace(glavna, '').replace(/\s*-\s*/, ' ').replace(/\.?\s*sk\.?$/i, '').trim())].join(', ') } : null
}

// Pred branjem urnika: urnik iz povezave, prenos gostovega urnika v nov račun, osvežitev po šestih urah
let tece = null
export function pripraviWise() {
  return (tece ??= (async () => {
    const nov = izNaslova(), g = beri(GOST)
    try {
      if (nov) await wise('/wise', 'PUT', nov)
      else if (g && !jeGost()) { localStorage.removeItem(GOST); await klic('/wise', 'PUT', g.telo) }
      else if (g && Date.now() - Date.parse(g.osvezeno) > SVEZE) await uvoziGost(g.telo)
    } catch (e) { console.warn('Wise:', e.message) }
  })().finally(() => { tece = null }))
}
