// © 2026 Domen Arnuš. Vse pravice pridržane.
import { Router } from 'express'
import Stanje from '../models/Stanje.js'
import { preveriZeton } from '../middleware/auth.js'
import { greVRacun } from '../../src/kljuci.js'

const r = Router()
const NAJVEC_KLJUCEV = 5000
const zaOdjemalca = ({ kljuc, vrednost, razlicica }) => ({ kljuc, vrednost, razlicica })
const varno = f => (req, res) => f(req, res).catch(err => {
  console.error(err.message)
  res.status(500).json({ napaka: 'Podatkov trenutno ni mogoče shraniti' })
})

r.use(preveriZeton)

// Vse ali samo spremenjeno od zadnjega branja (?po=čas strežnika)
r.get('/', varno(async (req, res) => {
  const cas = Date.now(), po = Number(req.query.po) || 0
  const pogoj = { lastnik: req.uporabnik.id, ...(po > 0 && { posodobljeno: { $gt: new Date(po) } }) }
  res.json({ cas, stanje: (await Stanje.find(pogoj).lean()).map(zaOdjemalca) })
}))

// Vsaka sprememba pove, iz katere različice je nastala. Če je na strežniku že novejša, se vrne v "sporno".
r.put('/', varno(async (req, res) => {
  const spremembe = req.body?.spremembe
  if (!Array.isArray(spremembe) || spremembe.length > 500 ||
      !spremembe.every(s => s && greVRacun(s.kljuc) && (s.vrednost === null || typeof s.vrednost === 'string') && Number.isInteger(s.razlicica ?? 0)))
    return res.status(400).json({ napaka: 'Neveljavni podatki' })
  const lastnik = req.uporabnik.id
  if (await Stanje.countDocuments({ lastnik }) + spremembe.filter(s => !s.razlicica).length > NAJVEC_KLJUCEV)
    return res.status(413).json({ napaka: 'V računu je preveč podatkov' })
  const shranjeno = [], sporno = []
  for (const { kljuc, vrednost, razlicica = 0 } of spremembe) {
    let d = null
    if (razlicica) {
      d = await Stanje.findOneAndUpdate({ lastnik, kljuc, razlicica }, { $set: { vrednost, posodobljeno: new Date() }, $inc: { razlicica: 1 } }, { new: true }).lean()
    } else {
      d = await Stanje.create({ lastnik, kljuc, vrednost }).catch(e => { if (e.code !== 11000) throw e })
    }
    if (d) shranjeno.push({ kljuc, razlicica: d.razlicica })
    else {
      const zdaj = await Stanje.findOne({ lastnik, kljuc }).lean()
      sporno.push(zdaj ? zaOdjemalca(zdaj) : { kljuc, vrednost: null, razlicica: 0 })
    }
  }
  res.json({ shranjeno, sporno })
}))

export default r
