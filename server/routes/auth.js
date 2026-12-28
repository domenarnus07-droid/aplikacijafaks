// © 2026 Domen Arnuš. Vse pravice pridržane.
import { Router } from 'express'
import User from '../models/User.js'
import crypto from 'crypto'
import { ustvariZeton, preveriZeton, omejiPrijavo, zabeleziPoskus } from '../middleware/auth.js'

const r = Router()
const STARO = '7df52bb91b423385e37223b72362c6a2f9be2fc4da090bd4dddc54a530a51242'

function veljavenEmail(e) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e).trim()) }

// POST /api/auth/registracija — samo email uporabniki
r.post('/registracija', async (req, res) => {
  try {
    const username = String(req.body?.username || ''), geslo = String(req.body?.geslo || '')
    if (!username.trim() || !geslo)
      return res.status(400).json({ napaka: 'E-mail in geslo sta obvezna' })
    if (!veljavenEmail(username))
      return res.status(400).json({ napaka: 'Vnesi veljaven e-mail naslov (npr. ime@domena.com)' })
    if (String(geslo).length < 8)
      return res.status(400).json({ napaka: 'Geslo mora imeti vsaj 8 znakov' })
    const obstaja = await User.findOne({ username: username.toLowerCase().trim() })
    if (obstaja)
      return res.status(409).json({ napaka: 'Ta e-mail je že registriran' })
    const user = await User.create({ username: username.trim(), geslo })
    const zeton = ustvariZeton({ id: user._id, username: user.username, vloga: user.vloga })
    res.status(201).json({ zeton, username: user.username, vloga: user.vloga })
  } catch (err) {
    console.error(err.message); res.status(500).json({ napaka: 'Strežnik trenutno ni dosegljiv, poskusi znova' })
  }
})

// POST /api/auth/prijava — admin z "admin", ostali z emailom
r.post('/prijava', omejiPrijavo, async (req, res) => {
  try {
    const username = String(req.body?.username || ''), geslo = String(req.body?.geslo || '')
    if (!username || !geslo)
      return res.status(400).json({ napaka: 'Vnesi uporabniško ime in geslo' })
    const user = await User.findOne({ username: username.toLowerCase().trim() })
    if (!user || !(await user.preveriGeslo(geslo))) {
      zabeleziPoskus(req, false)
      return res.status(401).json({ napaka: 'Napačno uporabniško ime ali geslo' })
    }
    // Staro privzeto geslo skrbnika je bilo javno v kodi, zato na spletu ne velja več
    if (user.vloga === 'admin' && process.env.RENDER && crypto.createHash('sha256').update(geslo).digest('hex') === STARO)
      return res.status(403).json({ napaka: 'To geslo ne velja več. V nastavitvah strežnika nastavi ADMIN_GESLO.' })
    zabeleziPoskus(req, true)
    const zeton = ustvariZeton({ id: user._id, username: user.username, vloga: user.vloga })
    res.json({ zeton, username: user.username, vloga: user.vloga })
  } catch (err) {
    console.error(err.message); res.status(500).json({ napaka: 'Strežnik trenutno ni dosegljiv, poskusi znova' })
  }
})

// GET /api/auth/jaz
r.get('/jaz', preveriZeton, (req, res) => {
  res.json({ username: req.uporabnik.username, vloga: req.uporabnik.vloga })
})

// GET /api/auth/uporabniki — samo admin
r.get('/uporabniki', preveriZeton, async (req, res) => {
  if (req.uporabnik.vloga !== 'admin') return res.status(403).json({ napaka: 'Samo admin' })
  const seznam = await User.find({}, 'username vloga ustvarjen').lean()
  res.json(seznam)
})

// DELETE /api/auth/uporabniki/:id — samo admin
r.delete('/uporabniki/:id', preveriZeton, async (req, res) => {
  if (req.uporabnik.vloga !== 'admin') return res.status(403).json({ napaka: 'Samo admin' })
  if (req.params.id === req.uporabnik.id) return res.status(400).json({ napaka: 'Ne moreš zbrisati sebe' })
  await User.findByIdAndDelete(req.params.id)
  res.json({ ok: true })
})

export default r
