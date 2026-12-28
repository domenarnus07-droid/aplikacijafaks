// © 2026 Domen Arnuš. Vse pravice pridržane.
import crypto from 'crypto'
import jwt from 'jsonwebtoken'
import mongoose from 'mongoose'

// Ključ za žetone: iz okolja, sicer naključen in shranjen v bazi. Nikoli ni zapisan v kodi.
let skrivnost = process.env.JWT_SECRET || crypto.randomBytes(48).toString('hex')

export async function pripraviSkrivnost() {
  if (process.env.JWT_SECRET) { skrivnost = process.env.JWT_SECRET; return }
  const d = await mongoose.connection.collection('nastavitve').findOneAndUpdate(
    { _id: 'jwt' }, { $setOnInsert: { vrednost: skrivnost } }, { upsert: true, returnDocument: 'after' })
  skrivnost = (d.value ?? d).vrednost
}

export function ustvariZeton(payload) {
  return jwt.sign(payload, skrivnost, { expiresIn: '30d' })
}

export function preveriZeton(req, res, next) {
  const glava = req.headers.authorization
  if (!glava?.startsWith('Bearer ')) return res.status(401).json({ napaka: 'Ni avtorizacije' })
  try {
    req.uporabnik = jwt.verify(glava.slice(7), skrivnost, { algorithms: ['HS256'] })
    next()
  } catch {
    res.status(401).json({ napaka: 'Prijava je potekla' })
  }
}

// Največ 8 zgrešenih gesel v 15 minutah za isti naslov in račun
const poskusi = new Map(), OKNO = 15 * 60 * 1000
const kljuc = req => `${req.ip}|${String(req.body?.username || '').toLowerCase().trim()}`
export function omejiPrijavo(req, res, next) {
  const p = poskusi.get(kljuc(req))
  if (p && p.n >= 8 && Date.now() - p.t < OKNO) return res.status(429).json({ napaka: 'Preveč poskusov. Počakaj 15 minut in poskusi znova.' })
  next()
}
export function zabeleziPoskus(req, uspel) {
  const k = kljuc(req)
  if (uspel) return poskusi.delete(k)
  const p = poskusi.get(k), t = Date.now()
  poskusi.set(k, p && t - p.t < OKNO ? { n: p.n + 1, t: p.t } : { n: 1, t })
}
setInterval(() => { for (const [k, p] of poskusi) if (Date.now() - p.t > OKNO) poskusi.delete(k) }, OKNO).unref()
