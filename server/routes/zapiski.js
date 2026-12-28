// © 2026 Domen Arnuš. Vse pravice pridržane.
import crypto from 'crypto'
import Zapisek from '../models/Zapisek.js'
import { zasebnePoti, moji } from '../zasebno.js'

const r = zasebnePoti(Zapisek, { posodobljen: -1 }, 'Zapisek ni bil najden')

// Povezava samo za branje: isti zapisek ima eno, dokler je lastnik ne ukine
const deljenje = nastavi => async (req, res) => {
  try {
    const z = await Zapisek.findOne({ _id: req.params.id, ...moji(req.uporabnik) })
    if (!z) return res.status(404).json({ napaka: 'Zapisek ni bil najden' })
    const zeton = nastavi ? z.deljenje || crypto.randomBytes(18).toString('base64url') : undefined
    if (z.deljenje !== zeton) await Zapisek.updateOne({ _id: z._id }, zeton ? { $set: { deljenje: zeton } } : { $unset: { deljenje: 1 } }, { timestamps: false })
    res.json({ deljenje: zeton ?? null })
  } catch (err) {
    if (err.name !== 'CastError') console.error(err.message)
    res.status(err.name === 'CastError' ? 404 : 500).json({ napaka: 'Povezave ni mogoče pripraviti' })
  }
}
r.post('/:id/deli', deljenje(true))
r.delete('/:id/deli', deljenje(false))

export default r
