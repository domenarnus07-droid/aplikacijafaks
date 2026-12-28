// © 2026 Domen Arnuš. Vse pravice pridržane.
// Uvoz urnika iz javnih strani Wise Timetable: izbira programa, letnika in skupine ter koledar iCalendar.
import Povezava from './models/Povezava.js'
import Stanje from './models/Stanje.js'
import UrniskiDogodek from './models/UrniskiDogodek.js'
import { beriICS } from './ics.js'
import { krajevni, premakni } from './cas.js'

const DOMA = 'https://www.wise-tt.com', NAJVEC = 6 * 1024 * 1024, SVEZE = 6 * 3600e3
const BARVE = ['#2563EB', '#7C3AED', '#DB2777', '#059669', '#D97706', '#4F46E5', '#0891B2', '#65A30D']
export class NapakaWise extends Error {}

const naWise = u => u.protocol === 'https:' && !u.port && !u.username && /^(?:[\w-]+\.)*wise-tt\.com$/.test(u.hostname)

// Povezava, ki jo Wise da pod "Dodaj v koledar" > "Kopiraj povezavo". Drugih strežnikov ne kličemo.
export function urediPovezavo(v) {
  try {
    const u = new URL(String(v).trim().replace(/^webcals?:/i, 'https:').replace(/^http:/i, 'https:'))
    return naWise(u) ? u.href : null
  } catch { return null }
}

async function prenesi(naslov) {
  let u = new URL(naslov)
  for (let skok = 0; skok < 4; skok++) {
    if (!naWise(u)) break
    let r
    try { r = await fetch(u, { redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { 'User-Agent': 'StudyOS' } }) }
    catch { throw new NapakaWise('Wise Timetable trenutno ne odgovarja') }
    if (r.status >= 300 && r.status < 400 && r.headers.get('location')) { u = new URL(r.headers.get('location'), u); continue }
    if (!r.ok) throw new NapakaWise(r.status === 404 ? 'Tega urnika na Wise Timetable ni' : 'Wise Timetable trenutno ne odgovarja')
    const kosi = []; let n = 0
    for await (const k of r.body) { n += k.length; if (n > NAJVEC) throw new NapakaWise('Urnik je prevelik'); kosi.push(k) }
    return Buffer.concat(kosi).toString('utf8')
  }
  throw new NapakaWise('Povezava ne vodi na Wise Timetable')
}

// ── Izbira ───────────────────────────────────────────────────────────────────
const ZNAKI = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }
const cisto = s => s.replace(/<[^>]+>/g, ' ').replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (c, d, h, i) => d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : ZNAKI[i] ?? c).replace(/\s+/g, ' ').trim()
const lastnost = (znacka, ime) => { const m = znacka.match(new RegExp(`\\s${ime}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i')); return m && cisto(m[1] ?? m[2] ?? m[3]) }

export function beriIzbiro(html, ime) {
  const s = [...html.matchAll(/<select\b[^>]*>[\s\S]*?<\/select>/gi)].map(m => m[0]).find(s => lastnost(s.match(/^<[^>]+>/)[0], 'name') === ime)
  return s ? [...s.matchAll(/(<option\b[^>]*>)([\s\S]*?)(?=<option|<\/option|<\/select|<\/optgroup)/gi)].map(m => ({ id: lastnost(m[1], 'value'), ime: cisto(m[2]) })).filter(o => o.id && o.ime) : []
}
export function beriSkupine(html) {
  const obrazec = [...html.matchAll(/<form\b[\s\S]*?<\/form>/gi)].map(m => m[0])
    .find(f => [...f.matchAll(/<input\b[^>]*>/gi)].some(([i]) => lastnost(i, 'name') === 'pickon' && lastnost(i, 'value') === 'g'))
  if (!obrazec) return []
  return [...obrazec.matchAll(/(<label\b[^>]*>)([\s\S]*?)<\/label>/gi)].map(([, oznaka, telo]) => {
    const vnos = [...telo.matchAll(/<input\b[^>]*>/gi)].map(m => m[0]).find(i => lastnost(i, 'name') === 'pick[]')
    return vnos && { id: lastnost(vnos, 'value'), ime: cisto(telo), pod: /\bis-child\b/.test(lastnost(oznaka, 'class') || '') }
  }).filter(s => s?.id && s.ime)
}

const predpomnilnik = new Map()
export async function izbira(sola, prog, letnik) {
  const pot = `/web/${sola}/?lang=sl${prog ? `&prog=${encodeURIComponent(prog)}` : ''}${letnik ? `&yr=${encodeURIComponent(letnik)}` : ''}`
  const p = predpomnilnik.get(pot)
  if (p && Date.now() - p.ob < SVEZE) return p.v
  const html = await prenesi(DOMA + pot)
  const v = letnik ? beriSkupine(html) : beriIzbiro(html, prog ? 'yr' : 'prog')
  if (predpomnilnik.size > 300) predpomnilnik.clear()
  if (!v.length && !prog) throw new NapakaWise('Wise trenutno ne pokaže seznama programov. Prilepi povezavo iz Wise.')
  if (v.length) predpomnilnik.set(pot, { ob: Date.now(), v })
  return v
}
export const povezavaSkupin = (sola, skupine) => `${DOMA}/web/${sola}/reports?g=${skupine.map(encodeURIComponent).join('_')}&lang=sl&format=ics`

// ── Uvoz ─────────────────────────────────────────────────────────────────────
const poenoti = s => s.toLowerCase().normalize('NFD').replace(/[^a-z0-9]+/g, ' ').trim()

// Wise piše vse z velikimi črkami: predmet dobi veliko samo začetnico, ime izvajalca pa vsaka beseda
const VRSTE = { PR: 'predavanja', RV: 'računalniške vaje', LV: 'laboratorijske vaje', SV: 'seminarske vaje', SE: 'seminar', TV: 'terenske vaje', AV: 'avditorne vaje' }
const kratica = b => /^(?:I|IT|IKT|IOT|UI|UX|AI|API|ERP|[IVX]{2,}|[^AEIOUR]{2,})$/.test(b)
const samoVelike = s => s === s.toUpperCase() && /\p{L}{4}/u.test(s)
const imePredmeta = s => samoVelike(s) ? s.replace(/\p{L}+/gu, (b, i) => kratica(b) ? b : i ? b.toLowerCase() : b[0] + b.slice(1).toLowerCase()) : s
const imeOsebe = s => samoVelike(s) ? s.toLowerCase().replace(/(^|[\s,-])(\p{L})/gu, (_, p, c) => p + c.toUpperCase()) : s

// "Rezervacija" je prazna blokada fakultete ali pa test: ime in vrsta sta zapisana v oklepaju opisa.
const REZ = /^rezervacija/i
const opisRezervacije = d => d.opis.match(/^\s*rez\.\s*(.+)$/im)?.[1].trim() || ''
export const praznaBlokada = d => REZ.test(d.naslov) && !opisRezervacije(d)
function izRezervacije(d) {
  const o = opisRezervacije(d), v = o.match(/\(([^()]*)/)?.[1].trim() || o, vrsta = /kolokvij/i.test(v) ? 'Kolokvij' : /test/i.test(v) ? 'Test' : /izpit/i.test(v) ? 'Izpit' : ''
  const predmet = v.match(/pri predmetu\s+([^,]+)/i)?.[1].trim()
  return { naslov: vrsta && predmet ? `${vrsta}: ${predmet}` : v[0].toUpperCase() + v.slice(1, 90), vrsta: vrsta.toLowerCase() || 'dogodek', isci: predmet }
}

export function vUro(d, predmeti = []) {
  if (REZ.test(d.naslov) && opisRezervacije(d)) {
    const r = izRezervacije(d), k = poenoti(r.isci || ''), predmet = predmeti.find(p => p?.ime && k && poenoti(p.ime) === k)
    return { naslov: r.naslov, vrsta: r.vrsta, prostor: d.prostor, izvajalec: opisRezervacije(d).split('(')[0].trim(), datum: d.datum, dan: d.dan, ura: d.ura, trajanje: d.trajanje, predmet: predmet?.id || '', barva: '#DC2626' }
  }
  const m = d.naslov.match(/^(.*?)\s*\(([A-ZČŠŽ]{1,3})\)$/) || d.naslov.match(/^(.*?)\s+([A-ZČŠŽ]{1,3})\s*\(([^)]*)\)$/), naslov = imePredmeta(m?.[1] || d.naslov)
  const polje = ime => d.opis.match(new RegExp(`^${ime}[^:]*:\\s*(.+)$`, 'im'))?.[1].trim()
  const k = poenoti(naslov), predmet = predmeti.find(p => p?.ime && (poenoti(p.ime) === k || (poenoti(p.ime).length > 3 && k.startsWith(poenoti(p.ime)))))
  let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) >>> 0
  return {
    naslov, vrsta: (m?.[3] || VRSTE[m?.[2]] || m?.[2] || '').toLowerCase(), prostor: d.prostor, izvajalec: imeOsebe(polje('izvajalc') || ''),
    datum: d.datum, dan: d.dan, ura: d.ura, trajanje: d.trajanje, predmet: predmet?.id || '', barva: predmet?.barva || BARVE[h % BARVE.length],
  }
}

// Glavna skupina prinese vaje vseh podskupin. Ostanejo predavanja, izbrane skupine in vrste vaj, pri katerih skupina ni izbrana.
const vrstaSkupine = (s, glavna) => s.startsWith(`${glavna} `) ? s.slice(glavna.length + 1).split(' ')[0] : ''
export function samoMoje(dogodki, glavna, izbrane) {
  const g = poenoti(glavna || ''), moje = new Set((izbrane || []).map(poenoti)), vrste = new Set([...moje].map(s => vrstaSkupine(s, g)).filter(Boolean))
  if (!g || !moje.size) return dogodki
  return dogodki.filter(d => {
    const skupine = d.opis.match(/^skupin[^:]*:\s*(.+)$/im)?.[1].split(',').map(poenoti).filter(Boolean)
    return !skupine?.length || skupine.some(s => s === g || moje.has(s) || (vrstaSkupine(s, g) && !vrste.has(vrstaSkupine(s, g))))
  })
}

const koledarji = new Map()
async function koledar(naslov, najvecStar = 0) {
  const p = koledarji.get(naslov)
  if (p && Date.now() - p.ob < najvecStar) return p.v
  const vsebina = await prenesi(naslov)
  if (!vsebina.includes('BEGIN:VCALENDAR')) throw new NapakaWise('Na tej povezavi ni koledarja. V Wise izberi Poročila, Dodaj v koledar in Kopiraj povezavo.')
  const v = beriICS(vsebina).filter(d => !praznaBlokada(d))
  koledarji.delete(naslov); koledarji.set(naslov, { ob: Date.now(), v })
  if (koledarji.size > 20) koledarji.delete(koledarji.keys().next().value)
  return v
}
const odKdaj = () => premakni(krajevni().datum, -7)

// Gost nima računa: ure dobi nazaj in jih hrani v svojem brskalniku, v bazi ne ostane nič
export async function zaGosta(naslov, { glavna, izbrane }, predmeti) {
  const od = odKdaj(), vsi = samoMoje(await koledar(naslov, 30 * 60e3), glavna, izbrane)
  if (!vsi.length) throw new NapakaWise('Wise za to skupino še nima vpisanih ur')
  const ure = new Map(vsi.filter(d => d.datum >= od).slice(0, 3000).map(d => [`${d.uid}|${d.datum}`, d]))
  return [...ure].map(([uid, d]) => ({ _id: `wise-${uid}`, uid, vir: 'wise', ...vUro(d, predmeti) }))
}

export async function uvozi(lastnik, naslov, { glavna, izbrane } = {}) {
  const od = odKdaj(), vsi = samoMoje(await koledar(naslov), glavna, izbrane), ure = vsi.filter(d => d.datum >= od).slice(0, 3000)
  const prej = await UrniskiDogodek.countDocuments({ lastnik, vir: 'wise', datum: { $gte: od } })
  if (!vsi.length) throw new NapakaWise('Wise za to skupino še nima vpisanih ur')
  if (prej > 20 && ure.length < prej / 4 && vsi.length < prej / 2) throw new NapakaWise('Wise je vrnil nepopoln urnik, zato je ostal prejšnji')
  let predmeti = []
  try { predmeti = JSON.parse((await Stanje.findOne({ lastnik, kljuc: 'studyos-predmeti' }).lean())?.vrednost || '[]') } catch { /* privzeti predmeti */ }
  const uidi = new Set(), delo = []
  for (const d of ure) {
    const uid = `${d.uid}|${d.datum}`
    if (uidi.has(uid)) continue
    uidi.add(uid)
    delo.push({ updateOne: { filter: { lastnik, uid }, update: { $set: { ...vUro(d, predmeti), vir: 'wise' } }, upsert: true } })
  }
  if (delo.length) await UrniskiDogodek.bulkWrite(delo, { ordered: false })
  await UrniskiDogodek.deleteMany({ lastnik, vir: 'wise', uid: { $nin: [...uidi] } })
  await Povezava.updateOne({ lastnik }, { $set: { 'wise.osvezeno': new Date(), 'wise.napaka': '' } })
  return uidi.size
}

// Vsakih šest ur, po en račun na minuto, da Wise ne dobi veliko zahtev naenkrat
async function osveziStare() {
  const p = await Povezava.findOne({ 'wise.naslov': { $ne: null }, 'wise.osvezeno': { $lt: new Date(Date.now() - SVEZE) } }).sort({ 'wise.osvezeno': 1 }).lean()
  if (!p) return
  try { await uvozi(p.lastnik, p.wise.naslov, p.wise) } catch (e) {
    await Povezava.updateOne({ _id: p._id }, { $set: { 'wise.osvezeno': new Date(), 'wise.napaka': e instanceof NapakaWise ? e.message : 'Osvežitev ni uspela' } })
  }
}

let tece = false
export function zazeniOsvezevanje() {
  setInterval(async () => {
    if (tece) return
    tece = true
    try { await osveziStare() } catch (e) { console.warn('Osvežitev urnika:', e.message.replace(/https?:\S+/g, '')) } finally { tece = false }
  }, 60000).unref()
}
