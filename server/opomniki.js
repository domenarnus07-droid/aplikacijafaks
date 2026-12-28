// © 2026 Domen Arnuš. Vse pravice pridržane.
// Vsako minuto pogleda, komu je treba v Discord poslati opomnik: jutranji pregled, izpit jutri in uro, ki se začne.
import Povezava from './models/Povezava.js'
import Poslano from './models/Poslano.js'
import Naloga from './models/Naloga.js'
import Stanje from './models/Stanje.js'
import UrniskiDogodek from './models/UrniskiDogodek.js'
import { poslji } from './discord.js'
import { krajevni, premakni, danTedna, razlikaDni, zapisUre } from './cas.js'
import { osveziStare } from './wise.js'

const MODRA = 0x2563EB, RDECA = 0xDC2626, ZELENA = 0x059669
const varno = s => String(s || '').replace(/([\\*_~`|>#[\]()])/g, '\\$1').replace(/\s+/g, ' ').slice(0, 120)
const kdaj = n => n < 0 ? `zamuja ${-n} ${-n === 1 ? 'dan' : -n === 2 ? 'dneva' : 'dni'}` : n === 0 ? 'danes' : n === 1 ? 'jutri' : `čez ${n} dni`
const dolgDatum = d => new Date(d).toLocaleDateString('sl-SI', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' })

const ureDneva = async (lastnik, datum) =>
  (await UrniskiDogodek.find({ lastnik, dan: danTedna(datum), datum: { $in: [null, '', datum] } }).lean()).sort((a, b) => a.ura - b.ura)

async function izpitiOd(lastnik, datum) {
  try {
    const s = await Stanje.findOne({ lastnik, kljuc: 'studyos-izpiti' }).lean()
    return JSON.parse(s?.vrednost || '[]').filter(i => i.datum && !i.opravljeno).map(i => ({ ...i, n: razlikaDni(datum, i.datum.slice(0, 10)) })).filter(i => i.n >= 0).sort((a, b) => a.n - b.n)
  } catch { return [] }
}

export async function jutranjiPregled(p, datum) {
  const { roki, izpiti, ure } = p.discord, polja = []
  if (ure) {
    const u = await ureDneva(p.lastnik, datum)
    if (u.length) polja.push({ name: 'Ure', value: u.slice(0, 12).map(x => `**${zapisUre(x.ura)}** ${varno(x.naslov)}${x.prostor ? `, ${varno(x.prostor)}` : ''}`).join('\n').slice(0, 1024) })
  }
  if (roki) {
    const n = (await Naloga.find({ lastnik: p.lastnik, opravljeno: false, rok: { $ne: null } }).lean())
      .map(x => ({ ...x, n: razlikaDni(datum, krajevni(x.rok).datum) })).filter(x => x.n <= 2).sort((a, b) => a.n - b.n)
    if (n.length) polja.push({ name: 'Roki', value: n.slice(0, 10).map(x => `${varno(x.besedilo)}: **${kdaj(x.n)}**`).join('\n').slice(0, 1024) })
  }
  if (izpiti) {
    const i = (await izpitiOd(p.lastnik, datum)).filter(x => x.n <= 14)
    if (i.length) polja.push({ name: 'Izpiti', value: i.slice(0, 8).map(x => `${varno(x.naziv)}: **${kdaj(x.n)}**`).join('\n').slice(0, 1024) })
  }
  return polja.length ? { embeds: [{ title: dolgDatum(datum).replace(/^./, c => c.toUpperCase()), color: MODRA, fields: polja }] } : null
}

// Vsak opomnik gre ven največ enkrat; če Discord začasno ne odgovarja, se poskusi znova čez minuto
async function enkrat(p, kljuc, sestavi) {
  const _id = `${p.lastnik}|${kljuc}`
  if (await Poslano.exists({ _id })) return
  const sporocilo = await sestavi()
  try { await Poslano.create({ _id }) } catch (e) { if (e.code === 11000) return; throw e }
  if (!sporocilo) return
  try {
    if (!(await poslji(p.discord.naslov, sporocilo)))
      await Povezava.updateOne({ _id: p._id }, { $set: { 'discord.vklopljeno': false, 'discord.napaka': 'Ta webhook v Discordu ne obstaja več. Ustvari novega in ga prilepi sem.' } })
  } catch (e) { await Poslano.deleteOne({ _id }); throw e }
}

export async function preglej(zdaj = new Date()) {
  const { datum, min } = krajevni(zdaj), jutri = premakni(datum, 1)
  for (const p of await Povezava.find({ 'discord.naslov': { $ne: null }, 'discord.vklopljeno': true }).lean()) {
    const d = p.discord
    try {
      if (min >= d.zjutraj * 60 && min < d.zjutraj * 60 + 240) await enkrat(p, `jutro|${datum}`, () => jutranjiPregled(p, datum))
      if (d.izpiti && min >= 18 * 60 && min < 23 * 60) await enkrat(p, `izpit|${datum}`, async () => {
        const i = (await izpitiOd(p.lastnik, datum)).filter(x => x.datum.slice(0, 10) === jutri)
        return i.length ? { embeds: [{ title: i.length > 1 ? 'Jutri imaš izpite' : 'Jutri imaš izpit', description: i.map(x => `**${varno(x.naziv)}**`).join('\n'), color: RDECA }] } : null
      })
      if (d.ure) for (const u of await ureDneva(p.lastnik, datum)) {
        const cez = Math.round(u.ura * 60) - min
        if (cez > 0 && cez <= d.prej) await enkrat(p, `ura|${datum}|${u._id}`, () => ({
          embeds: [{ title: `${varno(u.naslov)} čez ${cez} min`, description: [`${zapisUre(u.ura)} do ${zapisUre(u.ura + u.trajanje)}`, u.prostor && varno(u.prostor), u.izvajalec && varno(u.izvajalec)].filter(Boolean).join('\n'), color: ZELENA }],
        }))
      }
    } catch (e) { console.warn('Opomnik ni bil poslan:', e.message.replace(/https?:\S+/g, '')) }
  }
}

let tece = false
export function zazeniOpomnike() {
  setInterval(async () => {
    if (tece) return
    tece = true
    try { await preglej(); await osveziStare() } catch (e) { console.warn('Opomniki:', e.message.replace(/https?:\S+/g, '')) } finally { tece = false }
  }, 60000).unref()
}
