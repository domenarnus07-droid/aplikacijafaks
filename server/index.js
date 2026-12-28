// © 2026 Domen Arnuš. Vse pravice pridržane.
import express from 'express'
import compression from 'compression'
import dotenv from 'dotenv'
import path from 'path'
import { fileURLToPath } from 'url'
import { existsSync } from 'fs'
import { connectDB } from './db.js'
import zapiski  from './routes/zapiski.js'
import naloge   from './routes/naloge.js'
import urnik    from './routes/urnik.js'
import stanje from './routes/stanje.js'
import deljeno from './routes/deljeno.js'
import povezave from './routes/povezave.js'
import auth     from './routes/auth.js'
import User     from './models/User.js'
import Zapisek  from './models/Zapisek.js'
import Naloga   from './models/Naloga.js'
import UrniskiDogodek from './models/UrniskiDogodek.js'
import { pripraviSkrivnost } from './middleware/auth.js'
import { zazeniOsvezevanje } from './wise.js'

dotenv.config()

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const DIST = path.join(__dirname, '..', 'dist')

const app = express()
const PORT = process.env.PORT || 5000

app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use(compression())
app.use((_req, res, next) => {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'strict-origin-when-cross-origin' })
  next()
})
app.use(express.json({ limit: '2mb' }))

// ── Zdravje (vedno vrne OK — server teče) ────────────────────────────────────
app.get('/api/zdravje', (_req, res) => res.json({ status: 'ok' }))

// ── API poti ──────────────────────────────────────────────────────────────────
app.use('/api/auth',    auth)
app.use('/api/zapiski', zapiski)
app.use('/api/naloge',  naloge)
app.use('/api/urnik',   urnik)
app.use('/api/stanje',  stanje)
app.use('/api/deljeno', deljeno)
app.use('/api/povezave', povezave)

// ── Statične datoteke (built React app) ──────────────────────────────────────
if (existsSync(DIST)) {
  // Datoteke v /assets imajo v imenu odtis vsebine, zato jih brskalnik lahko hrani leto dni
  app.use('/assets', express.static(path.join(DIST, 'assets'), { immutable: true, maxAge: '1y', index: false }), (_req, res) => res.status(404).end())
  app.use(express.static(DIST))
  app.use('/api', (_req, res) => res.status(404).json({ napaka: 'Ni najdeno' }))
  app.get('*', (_req, res) => res.sendFile(path.join(DIST, 'index.html')))
} else {
  app.get('/', (_req, res) => res.send('<h2>StudyOS: najprej zaženi <code>npm run build</code></h2>'))
}

// ── Napake ────────────────────────────────────────────────────────────────────
app.use((err, _req, res, _next) => {
  console.error(err.stack)
  res.status(500).json({ napaka: 'Notranja napaka strežnika' })
})

// ── Prepreči crash ob neobravnavanih napakah ──────────────────────────────────
process.on('uncaughtException',  err => console.warn('⚠️  Neobravnavana napaka:', err.message))
process.on('unhandledRejection', err => console.warn('⚠️  Neobravnavana zavrnitev:', err?.message || err))

// ── ZAŽENI STREŽNIK TAKOJ — MongoDB se poveže v ozadju ───────────────────────
app.listen(PORT, () => {
  console.log(`🚀 StudyOS: http://localhost:${PORT}`)
})

// Baza v ozadju: če ni dosegljiva, poskusi znova, da se strežniku ni treba ponovno zagnati
async function zazeniBazo() {
  if (!(await connectDB())) return setTimeout(zazeniBazo, 15000)
  await pripraviSkrivnost()
  zazeniOsvezevanje()
  // Zapisi iz časa pred ločenimi računi dobijo lastnika, če je naveden njegov račun
  const stari = process.env.LASTNIK_STARIH && await User.findOne({ username: process.env.LASTNIK_STARIH.toLowerCase().trim() })
  if (stari) for (const M of [Zapisek, Naloga, UrniskiDogodek]) await M.updateMany({ lastnik: null }, { lastnik: String(stari._id) })
  // Skrbnik nastane samo z geslom iz nastavitve ADMIN_GESLO, geslo ni nikoli v kodi
  const geslo = process.env.ADMIN_GESLO
  if (!geslo) return
  const admin = await User.findOne({ username: 'admin' })
  if (!admin) { await User.create({ username: 'admin', geslo, vloga: 'admin' }); console.log('✅ Skrbnik ustvarjen') }
  else if (!(await admin.preveriGeslo(geslo))) { admin.geslo = geslo; await admin.save(); console.log('✅ Geslo skrbnika posodobljeno') }
}
zazeniBazo().catch(err => console.warn('⚠️  Zagon baze:', err.message))
