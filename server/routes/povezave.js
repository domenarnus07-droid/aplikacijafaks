// © 2026 Domen Arnuš. Vse pravice pridržane.
import { Router } from 'express'
import Povezava from '../models/Povezava.js'
import UrniskiDogodek from '../models/UrniskiDogodek.js'
import { preveriZeton } from '../middleware/auth.js'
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
  const { naslov: w, ...wise } = p.wise.toObject()
  return { wise: { ...wise, povezan: !!w, ur: w ? await UrniskiDogodek.countDocuments({ lastnik: p.lastnik, vir: 'wise', datum: { $gte: krajevni().datum } }) : 0 } }
}

r.use(preveriZeton)
r.get('/', varno(async req => zaOdjemalca(await moja(req.uporabnik.id))))

const koda = v => { if (typeof v !== 'string' || !/^[\w-]{1,40}$/.test(v)) throw new Napacno('Neveljavna izbira'); return v }
r.get('/wise/izbira', varno(async ({ query: q }) => izbira(koda(q.sola || 'feri'), q.prog && koda(q.prog), q.letnik && koda(q.letnik))))
r.put('/wise', varno(async req => {
  const { sola, skupine, ime, glavna, izbrane, naslov: vnos } = req.body || {}
  const naslov = vnos !== undefined ? urediPovezavo(vnos) : Array.isArray(skupine) && skupine.length && skupine.length <= 25 ? povezavaSkupin(koda(sola || 'feri'), skupine.map(koda)) : null
  if (!naslov) throw new Napacno(vnos !== undefined ? 'Povezava mora voditi na wise-tt.com' : 'Izberi vsaj eno skupino')
  const moje = vnos === undefined && typeof glavna === 'string' && Array.isArray(izbrane) ? { glavna: glavna.slice(0, 120), izbrane: izbrane.filter(s => typeof s === 'string').slice(0, 25).map(s => s.slice(0, 120)) } : { glavna: '', izbrane: [] }
  const p = await moja(req.uporabnik.id)
  // druga izbira: prejšnje ure ne štejejo za primerjavo
  const prejsnje = await UrniskiDogodek.find({ lastnik: p.lastnik, vir: 'wise' }).lean()
  await UrniskiDogodek.deleteMany({ lastnik: p.lastnik, vir: 'wise' })
  try { await uvozi(p.lastnik, naslov, moje) } catch (e) { if (prejsnje.length) await UrniskiDogodek.insertMany(prejsnje, { ordered: false }).catch(() => {}); throw e }
  const nov = await Povezava.findOneAndUpdate({ _id: p._id }, { $set: { 'wise.naslov': naslov, 'wise.ime': String(ime || 'Moj urnik').slice(0, 200), 'wise.glavna': moje.glavna, 'wise.izbrane': moje.izbrane } }, { new: true })
  return zaOdjemalca(nov)
}))
r.post('/wise/osvezi', varno(async req => {
  const p = await moja(req.uporabnik.id)
  if (!p.wise.naslov) throw new Napacno('Najprej poveži Wise Timetable')
  await uvozi(p.lastnik, p.wise.naslov, p.wise)
  return zaOdjemalca(await moja(p.lastnik))
}))
r.delete('/wise', varno(async req => {
  const p = await Povezava.findOneAndUpdate({ lastnik: req.uporabnik.id }, { $set: { wise: { naslov: null, ime: '', osvezeno: null, napaka: '' } } }, { new: true })
  await UrniskiDogodek.deleteMany({ lastnik: req.uporabnik.id, vir: 'wise' })
  return zaOdjemalca(p || await moja(req.uporabnik.id))
}))

export default r
