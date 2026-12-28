// © 2026 Domen Arnuš. Vse pravice pridržane.
import { Router } from 'express'
import Povezava from '../models/Povezava.js'
import UrniskiDogodek from '../models/UrniskiDogodek.js'
import { preveriZeton } from '../middleware/auth.js'
import { urediNaslov, preveriWebhook, poslji } from '../discord.js'
import { jutranjiPregled } from '../opomniki.js'
import { krajevni } from '../cas.js'
import { izbira, povezavaSkupin, urediPovezavo, uvozi, NapakaWise } from '../wise.js'

const r = Router()
class Napacno extends Error {}
const varno = f => async (req, res) => {
  try { res.json(await f(req)) } catch (e) {
    if (e instanceof Napacno || e instanceof NapakaWise) return res.status(400).json({ napaka: e.message })
    console.error('Povezave:', e.message.replace(/https?:\S+/g, ''))
    res.status(502).json({ napaka: 'Povezava trenutno ne deluje, poskusi čez minuto' })
  }
}
const moja = lastnik => Povezava.findOneAndUpdate({ lastnik }, { $setOnInsert: { lastnik } }, { upsert: true, new: true, setDefaultsOnInsert: true })

async function zaOdjemalca(p) {
  const { naslov: d, ...discord } = p.discord.toObject(), { naslov: w, ...wise } = p.wise.toObject()
  return { discord: { ...discord, povezan: !!d }, wise: { ...wise, povezan: !!w, ur: w ? await UrniskiDogodek.countDocuments({ lastnik: p.lastnik, vir: 'wise', datum: { $gte: krajevni().datum } }) : 0 } }
}

r.use(preveriZeton)
r.get('/', varno(async req => zaOdjemalca(await moja(req.uporabnik.id))))

r.put('/discord', varno(async req => {
  const p = await moja(req.uporabnik.id), b = req.body || {}, d = p.discord
  if (b.naslov !== undefined) {
    const naslov = urediNaslov(b.naslov)
    if (!naslov) throw new Napacno('To ni naslov Discordovega webhooka. Začne se s https://discord.com/api/webhooks/')
    const ime = await preveriWebhook(naslov)
    if (!ime) throw new Napacno('Discord tega webhooka ne pozna. Kopiraj ga še enkrat.')
    Object.assign(d, { naslov, kanal: ime, napaka: '', vklopljeno: true })
  }
  for (const k of ['vklopljeno', 'roki', 'izpiti', 'ure']) if (typeof b[k] === 'boolean') d[k] = b[k]
  for (const [k, od, doK] of [['zjutraj', 5, 12], ['prej', 5, 60]]) if (Number.isInteger(b[k]) && b[k] >= od && b[k] <= doK) d[k] = b[k]
  await p.save()
  return zaOdjemalca(p)
}))
r.delete('/discord', varno(async req => {
  const p = await moja(req.uporabnik.id)
  Object.assign(p.discord, { naslov: null, kanal: '', napaka: '' })
  await p.save()
  return zaOdjemalca(p)
}))
const zadnjiPoskus = new Map()
r.post('/discord/poskus', varno(async req => {
  const p = await moja(req.uporabnik.id), id = req.uporabnik.id
  if (!p.discord.naslov) throw new Napacno('Najprej poveži Discord')
  if (Date.now() - (zadnjiPoskus.get(id) || 0) < 5000) throw new Napacno('Počakaj nekaj sekund')
  zadnjiPoskus.set(id, Date.now())
  const pregled = await jutranjiPregled(p, krajevni().datum)
  const ok = await poslji(p.discord.naslov, { content: 'StudyOS je povezan. Takole bo videti jutranji pregled:', ...(pregled || { embeds: [{ description: 'Danes ni ur, rokov ali izpitov.', color: 0x2563EB }] }) })
  if (!ok) throw new Napacno('Ta webhook v Discordu ne obstaja več')
  return { ok }
}))

const koda = v => { if (typeof v !== 'string' || !/^[\w-]{1,40}$/.test(v)) throw new Napacno('Neveljavna izbira'); return v }
r.get('/wise/izbira', varno(async ({ query: q }) => izbira(koda(q.sola || 'feri'), q.prog && koda(q.prog), q.letnik && koda(q.letnik))))
r.put('/wise', varno(async req => {
  const { sola, skupine, ime, naslov: vnos } = req.body || {}
  const naslov = vnos !== undefined ? urediPovezavo(vnos) : Array.isArray(skupine) && skupine.length && skupine.length <= 25 ? povezavaSkupin(koda(sola || 'feri'), skupine.map(koda)) : null
  if (!naslov) throw new Napacno(vnos !== undefined ? 'Povezava mora voditi na wise-tt.com' : 'Izberi vsaj eno skupino')
  const p = await moja(req.uporabnik.id)
  await uvozi(p.lastnik, naslov)
  const nov = await Povezava.findOneAndUpdate({ _id: p._id }, { $set: { 'wise.naslov': naslov, 'wise.ime': String(ime || 'Moj urnik').slice(0, 200) } }, { new: true })
  return zaOdjemalca(nov)
}))
r.post('/wise/osvezi', varno(async req => {
  const p = await moja(req.uporabnik.id)
  if (!p.wise.naslov) throw new Napacno('Najprej poveži Wise Timetable')
  await uvozi(p.lastnik, p.wise.naslov)
  return zaOdjemalca(await moja(p.lastnik))
}))
r.delete('/wise', varno(async req => {
  const p = await Povezava.findOneAndUpdate({ lastnik: req.uporabnik.id }, { $set: { wise: { naslov: null, ime: '', osvezeno: null, napaka: '' } } }, { new: true })
  await UrniskiDogodek.deleteMany({ lastnik: req.uporabnik.id, vir: 'wise' })
  return zaOdjemalca(p || await moja(req.uporabnik.id))
}))

export default r
