// © 2026 Domen Arnuš. Vse pravice pridržane.
// Prijava in registracija ob živi mizi. Obrazec je uporaben takoj, animacije nikoli ne čakajo nanj.
import { useState, useRef } from 'react'
import { Noga } from '../components/Stran.jsx'
import MizaPrijava from '../components/MizaPrijava.jsx'
import '../prijava.css'

// Relativna pot (isti izvor kot server), deluje na Renderju in lokalno.
const BASE = '/api/auth'
const NAJMANJ = 8

const veljavenEmail = e => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(e).trim())
const cakaj = ms => new Promise(r => setTimeout(r, ms))
const znaki = n => n === 1 ? 'znak' : n === 2 ? 'znaka' : n < 5 ? 'znaki' : 'znakov'

export default function Prijava({ onPrijava }) {
  const [nacin, setNacin] = useState('prijava')
  const [email, setEmail] = useState('')
  const [geslo, setGeslo] = useState('')
  const [vidno, setVidno] = useState(false)
  const [pozabljeno, setPozabljeno] = useState(false)
  const [napake, setNapake] = useState({})
  const [stanje, setStanje] = useState('')   // '', 'nalaga', 'napaka', 'uspeh'
  const obrazec = useRef(null)
  const nov = nacin === 'registracija'

  function menjaj(k) { setNacin(k); setNapake({}); setPozabljeno(false); setStanje('') }

  function zavrni(n) {
    setNapake(n); setStanje('')
    requestAnimationFrame(() => setStanje('napaka'))
    setTimeout(() => setStanje(s => s === 'napaka' ? '' : s), 600)
    obrazec.current?.querySelector(n.email ? '#prijava-email' : n.geslo ? '#prijava-geslo' : 'button[type=submit]')?.focus()
  }

  async function posreduj(e) {
    e.preventDefault()
    if (stanje === 'nalaga' || stanje === 'uspeh') return
    const ime = email.trim().toLowerCase(), n = {}
    if (!ime) n.email = 'Vpiši svoj e-naslov.'
    else if (!veljavenEmail(ime) && (nov || ime !== 'admin')) n.email = 'E-naslov ni cel, na primer ime@domena.si.'
    if (!geslo) n.geslo = 'Vpiši geslo.'
    else if (nov && geslo.length < NAJMANJ) n.geslo = `Geslo naj ima vsaj ${NAJMANJ} znakov.`
    if (Object.keys(n).length) return zavrni(n)

    setNapake({}); setStanje('nalaga')
    try {
      const r = await fetch(`${BASE}/${nacin}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: ime, geslo }),
        signal: AbortSignal.timeout(8000),
      })
      const d = await r.json()
      if (!r.ok) return zavrni({ skupaj: d.napaka || 'Prijava ni uspela, preveri podatke.' })
      setStanje('uspeh')
      await cakaj(matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 750)
      localStorage.setItem('studyos-jwt', d.zeton)
      localStorage.setItem('studyos-username', d.username)
      localStorage.setItem('studyos-vloga', d.vloga)
      onPrijava({ username: d.username, vloga: d.vloga })
    } catch (err) {
      zavrni({ skupaj: err.name === 'TimeoutError' ? 'Strežnik se še prebuja. Poskusi znova čez nekaj sekund.' : 'Ni povezave s strežnikom.' })
    }
  }

  function brezPrijave() {
    localStorage.setItem('studyos-username', 'Gost')
    localStorage.setItem('studyos-vloga', 'gost')
    onPrijava({ username: 'Gost', vloga: 'gost', lokalno: true })
  }

  const manjka = NAJMANJ - geslo.length
  return (
    <div className="prijava">
      <MizaPrijava nacin={nacin} ime={email.split('@')[0].slice(0, 16)} znakov={geslo.length} stanje={stanje} />

      <main className={`prijava-plosca ${stanje}`}>
        <div className="prijava-znak"><span><i className="ti ti-school" /></span>StudyOS</div>

        <form ref={obrazec} onSubmit={posreduj} noValidate>
          <h1 key={nacin}>{nov ? 'Ustvari račun' : 'Prijava'}</h1>
          <p className="prijava-uvod" key={nacin + 'u'}>{nov ? 'Urnik, zapiski in ocene na vseh tvojih napravah.' : 'Tvoj urnik in zapiski te čakajo.'}</p>

          <div className="prijava-preklop" data-nov={nov || undefined}>
            <button type="button" aria-pressed={!nov} onClick={() => menjaj('prijava')}>Prijava</button>
            <button type="button" aria-pressed={nov} onClick={() => menjaj('registracija')}>Registracija</button>
          </div>

          <div className={`prijava-polje ${napake.email ? 'slabo' : ''}`}>
            <input id="prijava-email" name="email" inputMode="email" autoComplete="username" autoCapitalize="none" spellCheck="false" placeholder=" " value={email}
              aria-invalid={!!napake.email} aria-describedby="napaka-email" onChange={e => { setEmail(e.target.value); setNapake({}) }} />
            <label htmlFor="prijava-email">E-naslov</label>
            {veljavenEmail(email) && <i className="ti ti-check prijava-ok" />}
          </div>
          <p id="napaka-email" className="prijava-napaka" data-je={napake.email ? '' : undefined}><span>{napake.email}</span></p>

          <div className={`prijava-polje ${napake.geslo ? 'slabo' : ''}`}>
            <input id="prijava-geslo" name="geslo" type={vidno ? 'text' : 'password'} autoComplete={nov ? 'new-password' : 'current-password'} placeholder=" " value={geslo}
              aria-invalid={!!napake.geslo} aria-describedby="napaka-geslo" onChange={e => { setGeslo(e.target.value); setNapake({}) }} />
            <label htmlFor="prijava-geslo">Geslo</label>
            <button type="button" onClick={() => setVidno(v => !v)} aria-label={vidno ? 'Skrij geslo' : 'Pokaži geslo'}><i className={`ti ${vidno ? 'ti-eye-off' : 'ti-eye'}`} /></button>
          </div>
          <p id="napaka-geslo" className="prijava-napaka" data-je={napake.geslo ? '' : undefined}><span>{napake.geslo}</span></p>

          <div className="prijava-dodatek" data-nov={nov || undefined}>
            <div inert={nov ? undefined : ''} className="prijava-moc">
              <span>{Array.from({ length: NAJMANJ }, (_, i) => <i key={i} data-je={i < geslo.length || undefined} />)}</span>
              <small>{manjka > 0 ? `Še ${manjka} ${znaki(manjka)}` : 'Dovolj dolgo'}</small>
            </div>
            <div inert={nov ? '' : undefined} className="prijava-pozabljeno">
              <button type="button" aria-expanded={pozabljeno} onClick={() => setPozabljeno(p => !p)}>Pozabljeno geslo?</button>
            </div>
          </div>
          <p className="prijava-napaka mirno" data-je={pozabljeno ? '' : undefined}><span>Piši skrbniku StudyOS, da ti nastavi novo geslo.</span></p>
          <p className="prijava-napaka" role="alert" data-je={napake.skupaj ? '' : undefined}><span>{napake.skupaj}</span></p>

          <button type="submit" className="prijava-gumb">
            <span key={nacin}>{nov ? 'Ustvari račun' : 'Prijavi me'}</span>
            <i className="prijava-krog" />
            <svg viewBox="0 0 24 24"><path d="M5 12.5 l5 5 l9.5 -11" pathLength="1" /></svg>
          </button>
          <button type="button" className="prijava-brez" onClick={brezPrijave}>Nadaljuj brez računa</button>
        </form>
        <Noga />
      </main>
    </div>
  )
}
