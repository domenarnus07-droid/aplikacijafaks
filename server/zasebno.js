// © 2026 Domen Arnuš. Vse pravice pridržane.
// Skupne poti za podatke, ki pripadajo prijavljenemu uporabniku: vsak vidi in ureja samo svoje.
import { Router } from 'express'
import { preveriZeton } from './middleware/auth.js'

// Stari zapisi brez lastnika so nastali pred ločenimi računi, vidi jih samo skrbnik
export const moji = u => u.vloga === 'admin' ? { lastnik: { $in: [u.id, null] } } : { lastnik: u.id }
const cisto = ({ _id, lastnik, deljenje, ...ostalo } = {}) => ostalo

export function zasebnePoti(Model, vrstniRed, niNajden) {
  const r = Router()
  const varno = (f, koda) => async (req, res) => {
    try { await f(req, res) } catch (err) {
      const slab = err.name === 'ValidationError' || err.name === 'CastError'
      if (!slab) console.error(err.message)
      res.status(slab ? 400 : koda).json({ napaka: slab ? err.message : 'Podatkov trenutno ni mogoče shraniti' })
    }
  }
  r.use(preveriZeton)
  r.get('/', varno(async (req, res) => {
    res.json(await Model.find(moji(req.uporabnik)).sort(vrstniRed).lean())
  }, 500))
  r.post('/', varno(async (req, res) => {
    res.status(201).json(await Model.create({ ...cisto(req.body), lastnik: req.uporabnik.id }))
  }, 500))
  r.put('/:id', varno(async (req, res) => {
    const d = await Model.findOneAndUpdate({ _id: req.params.id, ...moji(req.uporabnik) }, { $set: cisto(req.body) }, { new: true, runValidators: true })
    d ? res.json(d) : res.status(404).json({ napaka: niNajden })
  }, 500))
  r.delete('/:id', varno(async (req, res) => {
    const d = await Model.findOneAndDelete({ _id: req.params.id, ...moji(req.uporabnik) })
    d ? res.json({ sporocilo: 'Izbrisano' }) : res.status(404).json({ napaka: niNajden })
  }, 500))
  return r
}
