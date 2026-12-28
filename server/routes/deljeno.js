// © 2026 Domen Arnuš. Vse pravice pridržane.
// Javno branje deljenega zapiska. Povezava je naključna in jo lastnik lahko kadarkoli ukine.
import { Router } from 'express'
import Zapisek from '../models/Zapisek.js'

const r = Router()
r.get('/:zeton', async (req, res) => {
  res.set({ 'Cache-Control': 'no-store', 'X-Robots-Tag': 'noindex' })
  try {
    const { zeton } = req.params
    const z = /^[\w-]{24}$/.test(zeton) && await Zapisek.findOne({ deljenje: zeton }).select('naslov vsebina posodobljen').lean()
    if (!z) return res.status(404).json({ napaka: 'Ta zapisek ni več deljen.' })
    res.json({ naslov: z.naslov, vsebina: z.vsebina, posodobljen: z.posodobljen })
  } catch (err) {
    console.error(err.message)
    res.status(500).json({ napaka: 'Zapiska trenutno ni mogoče odpreti.' })
  }
})
export default r
