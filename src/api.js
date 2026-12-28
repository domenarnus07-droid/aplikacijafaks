// © 2026 Domen Arnuš. Vse pravice pridržane.
import { prikaziObvestilo } from './toast.js'

// Relativna pot — server streže frontend in API na istem izvoru (deluje na Renderju).
const BASE = '/api'

// ── localStorage keys ─────────────────────────────────────────────────────────
const KLJUCI = {
  zapiski: 'studyos-local-zapiski',
  naloge:  'studyos-local-naloge',
  urnik:   'studyos-local-urnik',
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function genId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `lok-${Math.random().toString(36).slice(2)}-${Date.now()}`
}
function beriLS(k) {
  try { return JSON.parse(localStorage.getItem(k) || '[]') } catch { return [] }
}
function shraniLS(k, v) {
  try { localStorage.setItem(k, JSON.stringify(v)) } catch {}
}

// ── Backend availability (cached 8s) ──────────────────────────────────────────
let _backendOk = null
let _zadnjePrev = 0
async function backendOk() {
  const zdaj = Date.now()
  if (zdaj - _zadnjePrev < 8000 && _backendOk !== null) return _backendOk
  _zadnjePrev = zdaj
  try {
    const r = await fetch(`${BASE}/zdravje`, { signal: AbortSignal.timeout(1500) })
    _backendOk = r.ok
  } catch { _backendOk = false }
  return _backendOk
}
export async function preveriPovezavo() { return backendOk() }

// Kratka prekinitev (nov zagon strežnika) ni vredna obvestila: pove šele, če čez nekaj sekund še ni povezave
let _cakaObvestilo = null
function opozoriBrezPovezave() {
  _cakaObvestilo ??= setTimeout(async () => {
    _zadnjePrev = 0
    if (!(await backendOk())) prikaziObvestilo('Ni povezave, prikazujem shranjene podatke', 'info')
    _cakaObvestilo = null
  }, 7000)
}

const prijava = () => localStorage.getItem('studyos-jwt') || ''

export async function apiKlic(pot, moznosti = {}) {
  const zeton = prijava()
  const r = await fetch(`${BASE}${pot}`, {
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${zeton}` },
    signal: AbortSignal.timeout(5000),
    ...moznosti,
  })
  if (!r.ok) {
    if (r.status === 401 && zeton && zeton === prijava()) {
      prikaziObvestilo('Prijava je potekla, prijavi se znova', 'info')
      window.dispatchEvent(new CustomEvent('studyos:prijava-potekla'))
    }
    const e = await r.json().catch(() => ({}))
    throw Object.assign(new Error(e.napaka || e.error || `HTTP ${r.status}`), { status: r.status })
  }
  return r.json()
}

// ── Več računov na istem računalniku ─────────────────────────────────────────
// Podatki prejšnjega računa se pospravijo pod njegovo ime in se vrnejo, ko se spet prijavi.
const SKUPNO = new Set(['studyos-jwt', 'studyos-username', 'studyos-vloga', 'studyos-lastnik', 'studyos-tema', 'studyos-barva-akcent'])
export function zamenjajUporabnika(novi) {
  const stari = localStorage.getItem('studyos-lastnik')
  if (stari === novi) return false
  // kar je nastalo brez prijave, se prenese v račun
  if (!stari || (stari === 'Gost' && localStorage.getItem(`racun:${novi}`) === null)) { localStorage.setItem('studyos-lastnik', novi); return false }
  const kljuci = Object.keys(localStorage).filter(k => k.startsWith('studyos-') && !SKUPNO.has(k))
  try {
    localStorage.setItem(`racun:${stari}`, JSON.stringify(Object.fromEntries(kljuci.map(k => [k, localStorage.getItem(k)]))))
  } catch {
    // ni prostora za kopijo: na strežniku je vse shranjeno, neposlano pa raje prekinemo, kot izgubimo
    prikaziObvestilo('V brskalniku ni dovolj prostora za drug račun', 'napaka')
  }
  if (localStorage.getItem(`racun:${stari}`) === null) return false
  kljuci.forEach(k => localStorage.removeItem(k))
  const shranjeno = JSON.parse(localStorage.getItem(`racun:${novi}`) || '{}')
  localStorage.removeItem(`racun:${novi}`)
  for (const [k, v] of Object.entries(shranjeno)) localStorage.setItem(k, v)
  localStorage.setItem('studyos-lastnik', novi)
  return true
}

// ── Zapiski, naloge in urnik: skupna shramba ─────────────────────────────────
// Vsaka sprememba se najprej shrani v brskalnik, nato na strežnik. Kar nastane brez
// interneta (_lokalno, _neposlano, izbrisani), se pošlje ob naslednjem branju.
function zbirka(ime, { sporocilo, naKonec } = {}) {
  const K = KLJUCI[ime], IZBRISANI = `${K}-izbrisani`, posiljam = new Set()
  const zamenjaj = (id, f) => shraniLS(K, beriLS(K).map(x => x._id === id ? f(x) : x))
  const zaStreznik = ({ _id, _lokalno, _neposlano, createdAt, updatedAt, ustvarjen, posodobljen, __v, lastnik, deljenje, ...p }) => p
  const zavrnjeno = e => e.status >= 400 && e.status < 500 && e.status !== 401 && e.status !== 429
  let branje = null

  async function posljiZaostalo() {
    for (const id of beriLS(IZBRISANI)) {
      try { await apiKlic(`/${ime}/${id}`, { method: 'DELETE' }) } catch (e) { if (!zavrnjeno(e)) throw e }
      shraniLS(IZBRISANI, beriLS(IZBRISANI).filter(x => x !== id))
    }
    for (const x of beriLS(K)) {
      if (posiljam.has(x._id) || !(x._lokalno || x._neposlano)) continue
      try {
        const srv = x._lokalno
          ? await apiKlic(`/${ime}`, { method: 'POST', body: JSON.stringify(zaStreznik(x)) })
          : await apiKlic(`/${ime}/${x._id}`, { method: 'PUT', body: JSON.stringify(zaStreznik(x)) })
        zamenjaj(x._id, () => srv)
      } catch (e) {
        if (!zavrnjeno(e)) throw e
        // na drugi napravi izbrisano, tu pa spremenjeno: ostane kot nov vnos
        if (e.status === 404) zamenjaj(x._id, ({ _neposlano, ...y }) => ({ ...y, _id: genId(), _lokalno: true }))
      }
    }
  }

  async function preberi() {
    if (await backendOk()) {
      try {
        await posljiZaostalo()
        const d = await apiKlic(`/${ime}`)
        const cakajo = beriLS(K).filter(x => x._lokalno || x._neposlano), ids = new Set(cakajo.map(x => x._id))
        const vse = [...cakajo, ...d.filter(x => !ids.has(x._id))]
        shraniLS(K, vse)
        return vse
      } catch {}
    }
    const lok = beriLS(K)
    if (lok.length && sporocilo) opozoriBrezPovezave()
    return lok
  }

  return {
    pridobi: () => (branje ??= preberi().finally(() => { branje = null })),
    async ustvari(podatki) {
      const ts = new Date().toISOString()
      const lok = { ...podatki, _id: genId(), _lokalno: true, createdAt: ts, updatedAt: ts }
      const s = beriLS(K); naKonec ? s.push(lok) : s.unshift(lok); shraniLS(K, s)
      posiljam.add(lok._id)
      try {
        if (await backendOk()) {
          const srv = await apiKlic(`/${ime}`, { method: 'POST', body: JSON.stringify(podatki) })
          zamenjaj(lok._id, () => srv)
          return srv
        }
      } catch {} finally { posiljam.delete(lok._id) }
      return lok
    },
    async posodobi(id, podatki) {
      zamenjaj(id, x => ({ ...x, ...podatki, updatedAt: new Date().toISOString(), ...(x._lokalno ? {} : { _neposlano: true }) }))
      const trenutni = beriLS(K).find(x => x._id === id)
      if (trenutni?._lokalno) return trenutni
      const poslano = JSON.stringify(trenutni)
      try {
        if (await backendOk()) {
          const srv = await apiKlic(`/${ime}/${id}`, { method: 'PUT', body: JSON.stringify(podatki) })
          // če je vmes prišla nova sprememba, ostane novejša
          zamenjaj(id, x => JSON.stringify(x) === poslano ? srv : x)
          return srv
        }
      } catch {}
      return trenutni || null
    },
    async izbrisi(id) {
      const x = beriLS(K).find(x => x._id === id)
      shraniLS(K, beriLS(K).filter(x => x._id !== id))
      if (x?._lokalno) return true
      shraniLS(IZBRISANI, [...beriLS(IZBRISANI), id])
      try {
        if (await backendOk()) {
          await apiKlic(`/${ime}/${id}`, { method: 'DELETE' })
          shraniLS(IZBRISANI, beriLS(IZBRISANI).filter(x => x !== id))
        }
      } catch {}
      return true
    },
  }
}

const zapiski = zbirka('zapiski', { sporocilo: true })
export const pridobiZapiske = zapiski.pridobi
export const ustvariZapisek = zapiski.ustvari
export const posodobiZapisek = zapiski.posodobi
export const izbrisiZapisek = zapiski.izbrisi
// Povezava samo za branje; vrne žeton ali null, ko je deljenje ukinjeno
export async function deliZapisek(id, vklopi = true) {
  const { deljenje } = await apiKlic(`/zapiski/${id}/deli`, { method: vklopi ? 'POST' : 'DELETE' })
  shraniLS(KLJUCI.zapiski, beriLS(KLJUCI.zapiski).map(z => z._id === id ? { ...z, deljenje: deljenje || undefined } : z))
  return deljenje
}

const naloge = zbirka('naloge', { sporocilo: true })
export const pridobiNaloge = naloge.pridobi
export const ustvariNalogo = naloge.ustvari
export const posodobiNalogo = naloge.posodobi
export const izbrisiNalogo = naloge.izbrisi
export const preklopiOpravljenost = (id, opravljeno) => naloge.posodobi(id, { opravljeno })

const urnik = zbirka('urnik', { naKonec: true })
export async function pridobiUrnik() {
  const { pripraviWise } = await import('./wise.js')
  await pripraviWise()
  return urnik.pridobi()
}
export const shraniUreWise = ure => shraniLS(KLJUCI.urnik, [...beriLS(KLJUCI.urnik).filter(u => u.vir !== 'wise'), ...ure])
export const ustvariUrniskiVnos = urnik.ustvari
export const posodobiUrniskiVnos = urnik.posodobi
export const izbrisiUrniskiVnos = urnik.izbrisi

// ════════════════════════════════════════════════════════════════════════════
// AI — podpora za več ponudnikov
// ════════════════════════════════════════════════════════════════════════════

function getPonudnik() { return localStorage.getItem('studyos-ai-ponudnik') || 'groq' }
function getKljuc() {
  const ponudnik = getPonudnik()
  // Najprej išči ključ specifičen za ponudnika, nato fallback na stari splošni ključ
  return localStorage.getItem(`studyos-ai-kljuc-${ponudnik}`)
      || localStorage.getItem('studyos-ai-kljuc')
      || ''
}

// ── Anthropic (plačljiv, najbolj zmogljiv) ────────────────────────────────────
async function anthropicKlic(sistemsko, sporocila, kljuc, maxTokens = 1024) {
  const telo = { model: 'claude-haiku-4-5-20251001', max_tokens: maxTokens, messages: sporocila }
  if (sistemsko) telo.system = sistemsko
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': kljuc,
      'anthropic-version': '2023-06-01',
      'anthropic-dangerous-direct-browser-access': 'true',
    },
    body: JSON.stringify(telo),
  })
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error?.message || `Anthropic ${r.status}`) }
  return (await r.json()).content?.[0]?.text || ''
}

// ── Groq (ZASTONJ — 14.400 klicev/dan) ───────────────────────────────────────
async function groqKlic(sistemsko, sporocila, kljuc, maxTokens = 1024) {
  const messages = []
  if (sistemsko) messages.push({ role: 'system', content: sistemsko })
  messages.push(...sporocila.filter(s => s.role === 'user' || s.role === 'assistant'))
  const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${kljuc}` },
    body: JSON.stringify({ model: 'llama-3.1-8b-instant', messages, max_tokens: maxTokens }),
  })
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error?.message || `Groq ${r.status}`) }
  return (await r.json()).choices?.[0]?.message?.content || ''
}

// ── Google Gemini (ZASTONJ — 1.500 klicev/dan) ───────────────────────────────
async function geminiKlic(sistemsko, sporocila, kljuc, maxTokens = 1024) {
  const contents = sporocila
    .filter(s => s.role === 'user' || s.role === 'assistant')
    .map(s => ({ role: s.role === 'assistant' ? 'model' : 'user', parts: [{ text: s.content }] }))
  const telo = { contents, generationConfig: { maxOutputTokens: maxTokens } }
  if (sistemsko) telo.systemInstruction = { parts: [{ text: sistemsko }] }
  const r = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-1.5-flash:generateContent?key=${kljuc}`,
    { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(telo) }
  )
  if (!r.ok) { const e = await r.json().catch(() => ({})); throw new Error(e.error?.message || `Gemini ${r.status}`) }
  return (await r.json()).candidates?.[0]?.content?.parts?.[0]?.text || ''
}

// ── Ollama (LOKALNO — brez interneta) ─────────────────────────────────────────
async function ollamaKlic(sistemsko, sporocila) {
  const ollamaUrl = localStorage.getItem('studyos-ollama-url') || 'http://localhost:11434'
  const model = localStorage.getItem('studyos-ollama-model') || 'llama3.2'
  const messages = []
  if (sistemsko) messages.push({ role: 'system', content: sistemsko })
  messages.push(...sporocila.filter(s => s.role === 'user' || s.role === 'assistant'))
  const r = await fetch(`${ollamaUrl}/api/chat`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ model, messages, stream: false }),
  })
  if (!r.ok) throw new Error(`Ollama ${r.status} — ali je Ollama zagnan?`)
  return (await r.json()).message?.content || ''
}

// ── Centralni AI klic ─────────────────────────────────────────────────────────
async function aiKlic(sistemsko, sporocila, maxTokens = 1024) {
  const ponudnik = getPonudnik()
  const kljuc    = getKljuc()

  if (ponudnik === 'ollama') return await ollamaKlic(sistemsko, sporocila)
  if (!kljuc) throw new Error('Ni AI API ključa — nastavi ga v Nastavitvah')

  switch (ponudnik) {
    case 'groq':     return await groqKlic(sistemsko, sporocila, kljuc, maxTokens)
    case 'gemini':   return await geminiKlic(sistemsko, sporocila, kljuc, maxTokens)
    default:         return await anthropicKlic(sistemsko, sporocila, kljuc, maxTokens)
  }
}

// ── Javne AI funkcije ─────────────────────────────────────────────────────────
export async function aiRazgovor(vsebina, sporocila) {
  const sistemsko = vsebina
    ? `Si asistent za učenje. Pomagaš študentu pri razumevanju snovi.\n\nZapisek:\n---\n${vsebina.slice(0, 4000)}\n---\n\nOdgovarjaj v slovenščini, kratko in jasno.`
    : 'Si asistent za učenje za slovenskega študenta. Odgovarjaj v slovenščini, kratko in jasno.'
  return await aiKlic(sistemsko, (sporocila || []).slice(-12))
}

export async function povzemiZapisek(vsebina) {
  return await aiKlic(
    'Povzemi ta zapisek v 3–5 kratkih točkah (•). Odgovori samo v slovenščini. Ne dodajaj uvoda ali zaključka.',
    [{ role: 'user', content: vsebina }],
    512
  )
}

export async function aiNacrtUcenja(izpit, predmetIme) {
  const danes = new Date().toISOString().slice(0, 10)
  const dniDo = Math.max(0, Math.round((new Date(izpit.datum) - new Date()) / 86400000))
  const prompt = `Izpit: **${izpit.naziv}**
Predmet: ${predmetIme || 'ni določen'}
Datum izpita: ${izpit.datum} (čez ${dniDo} dni)
Danes: ${danes}
${izpit.opomba ? `Opomba: ${izpit.opomba}` : ''}

Sestavi konkreten tedenski načrt učenja od danes do izpita.
- Razdeli čas na logične tematske sklope
- Za vsak dan navedi kratko nalogo (1–2 stavka)
- Zadnji 2 dni: ponavljanje in simulacija
- Bodi realen — upoštevaj ${dniDo} dni časa
Odgovarjaj v slovenščini, v obliki markdown.`
  return await aiKlic('Si mentor za načrtovanje učenja. Odgovarjaj jedrnato in praktično.', [{ role: 'user', content: prompt }], 1500)
}

export async function generirajFlashcards(vsebina) {
  const prompt = `Iz spodnje vsebine zapiska ustvari 5–10 flashcard kartic v formatu:

Q: [kratko vprašanje]
A: [jasen, jedrnat odgovor]

Odgovarjaj samo v slovenščini. Vrni SAMO kartice, brez uvoda.

Vsebina zapiska:
${vsebina.slice(0, 3000)}`
  return await aiKlic('', [{ role: 'user', content: prompt }], 1024)
}
