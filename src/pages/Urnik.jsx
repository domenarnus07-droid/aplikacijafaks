// © 2026 Domen Arnuš. Vse pravice pridržane.
import Ikona from '../components/Ikona.jsx'
import { useState, useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { ureTedna, ponedeljek, dodajDni, danTedna, iso, uraMin, zapisCasa } from '../teden.js'
import { mirno } from '../animacije.jsx'
import { useLetUr } from '../vstop.jsx'
import { pridobiUrnik, ustvariUrniskiVnos, posodobiUrniskiVnos, izbrisiUrniskiVnos } from '../api.js'
import { prikaziObvestilo } from '../toast.js'
import { useApp } from '../App.jsx'
import { barvaUre } from '../barve.js'
import Stran, { Preklop, oblika } from '../components/Stran.jsx'

const DNEVI = ['Ponedeljek', 'Torek', 'Sreda', 'Četrtek', 'Petek', 'Sobota', 'Nedelja']
const URE_IZBIRE = Array.from({ length: 13 }, (_, i) => i + 7)   // 7..19

const BARVE = [
  '#2563EB','#7C3AED','#DB2777','#059669',
  '#D97706','#DC2626','#0891B2','#65A30D',
]

const PRAZEN_OBRAZEC = { naslov: '', dan: 0, ura: 8, trajanje: 1, barva: '#2563EB', predmet: '' }

// ── Modalni obrazec ───────────────────────────────────────────────────────────
function DogodekModal({ dogodek, onZapri, onShrani, predmeti }) {
  const [obrazec, setObrazec] = useState(dogodek ? { ...dogodek } : PRAZEN_OBRAZEC)
  const [shranjujem, setShranjujem] = useState(false)
  const set = (k, v) => setObrazec(f => ({ ...f, [k]: v }))

  async function oddaj(e) {
    e.preventDefault()
    if (!obrazec.naslov.trim()) { prikaziObvestilo('Naslov je obvezen', 'napaka'); return }
    setShranjujem(true)
    await onShrani(obrazec)
    setShranjujem(false)
    onZapri()
  }

  return (
    <div className="modal-ozadje" onClick={e => e.target === e.currentTarget && onZapri()}>
      <div className="modal">
        <h2 className="modal-naslov">{dogodek?._id ? 'Uredi uro' : 'Dodaj uro'}</h2>
        <form onSubmit={oddaj}>
          <div className="vnosna-vrstica">
            <label className="vnosna-oznaka">Naslov *</label>
            <input className="vhod" value={obrazec.naslov} onChange={e => set('naslov', e.target.value)} placeholder="npr. Predavanja iz Informatike" />
          </div>

          <div className="vnosni-par">
            <div className="vnosna-vrstica" style={{ marginBottom: 0 }}>
              <label className="vnosna-oznaka">Dan</label>
              <select className="vhod izbira" value={obrazec.dan} onChange={e => set('dan', +e.target.value)}>
                {DNEVI.slice(0, 5).map((d, i) => <option key={i} value={i}>{d}</option>)}
              </select>
            </div>
            <div className="vnosna-vrstica" style={{ marginBottom: 0 }}>
              <label className="vnosna-oznaka">Ura začetka</label>
              <select className="vhod izbira" value={obrazec.ura} onChange={e => set('ura', +e.target.value)}>
                {URE_IZBIRE.map(u => <option key={u} value={u}>{u}:00</option>)}
              </select>
            </div>
          </div>

          <div className="vnosni-par" style={{ marginTop: 14 }}>
            <div className="vnosna-vrstica" style={{ marginBottom: 0 }}>
              <label className="vnosna-oznaka">Trajanje (ure)</label>
              <select className="vhod izbira" value={obrazec.trajanje} onChange={e => set('trajanje', +e.target.value)}>
                {[1,2,3,4].map(t => <option key={t} value={t}>{t}h</option>)}
              </select>
            </div>
            <div className="vnosna-vrstica" style={{ marginBottom: 0 }}>
              <label className="vnosna-oznaka">Predmet</label>
              <select className="vhod izbira" value={obrazec.predmet} onChange={e => set('predmet', e.target.value)}>
                <option value="">Brez predmeta</option>
                {predmeti.map(p => <option key={p.id} value={p.id}>{p.ime}</option>)}
              </select>
            </div>
          </div>

          <div className="vnosna-vrstica" style={{ marginTop: 14 }}>
            <label className="vnosna-oznaka">Barva</label>
            <div className="barvni-izbirnik">
              {BARVE.map(b => (
                <button
                  key={b}
                  type="button"
                  className={`barva-gumb ${obrazec.barva === b ? 'izbrana' : ''}`}
                  style={{ background: b }}
                  onClick={() => set('barva', b)}
                />
              ))}
            </div>
          </div>

          <div className="modal-dno">
            <button type="button" className="gumb gumb-sekundarni" onClick={onZapri}>Prekliči</button>
            <button type="submit" className="gumb gumb-primarni" disabled={shranjujem}>
              {shranjujem ? '…' : dogodek?._id ? 'Shrani' : 'Dodaj uro'}
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── ICS uvoz ─────────────────────────────────────────────────────────────────
function parseICS(besedilo) {
  const dnevi = ['ponedeljek','torek','sreda','četrtek','petek','sobota','nedelja']
  const dnEn  = { MO: 0, TU: 1, WE: 2, TH: 3, FR: 4, SA: 5, SU: 6 }
  const rezultati = [], videne = new Set()   // urnik s fakultete ima vsak teden posebej, v tednu ostane vsaka ura enkrat

  const dogodki = besedilo.split('BEGIN:VEVENT').slice(1)
  for (const blok of dogodki) {
    try {
      const get = (k) => {
        const m = blok.match(new RegExp(`^${k}[^:]*:(.+)$`, 'm'))
        return m ? m[1].replace(/\r/g, '').trim() : null
      }
      const naslov  = get('SUMMARY') || 'Brez naslova'
      const dtstart = get('DTSTART')
      const dtend   = get('DTEND')
      const rrule   = get('RRULE')

      if (!dtstart) continue

      // Izvleci uro začetka (oblika: YYYYMMDDTHHMMSS ali YYYYMMDDTHHMMSZ)
      const timeMatch = dtstart.match(/T(\d{2})(\d{2})/)
      const utc = /Z$/.test(dtstart) && dtstart.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})/)
      const ura = utc ? new Date(Date.UTC(utc[1], utc[2] - 1, utc[3], utc[4], utc[5])).getHours() : timeMatch ? parseInt(timeMatch[1]) : 8

      // Trajanje
      let trajanje = 1
      if (dtend) {
        const endMatch = dtend.match(/T(\d{2})(\d{2})/)
        if (endMatch) {
          const konecUra = parseInt(endMatch[1])
          const konecMin = parseInt(endMatch[2])
          const zacMin   = timeMatch ? parseInt(timeMatch[2]) : 0
          trajanje = Math.max(1, Math.round(((konecUra * 60 + konecMin) - (parseInt(timeMatch?.[1] ?? 8) * 60 + zacMin)) / 60))
        }
      }

      // Dan tedna iz datuma ali RRULE BYDAY
      let dan = -1
      const dateMatch = dtstart.match(/^(\d{4})(\d{2})(\d{2})/)
      if (dateMatch) {
        const d = new Date(parseInt(dateMatch[1]), parseInt(dateMatch[2])-1, parseInt(dateMatch[3]))
        dan = d.getDay() === 0 ? 6 : d.getDay() - 1  // 0=pon
      }
      if (rrule) {
        const byday = rrule.match(/BYDAY=([A-Z,]+)/)
        if (byday) {
          const dni = byday[1].split(',').map(d => dnEn[d] ?? -1).filter(d => d >= 0 && d <= 4)
          if (dni.length > 0) dan = dni[0]
        }
      }
      if (dan < 0 || dan > 4) continue  // preskoči vikende in neznane

      const enaka = `${naslov}|${dan}|${ura}`
      if (videne.has(enaka)) continue
      videne.add(enaka)
      rezultati.push({ naslov, dan, ura, trajanje, barva: '#2563EB', predmet: '' })
    } catch { /* preskoči pokvarjen blok */ }
  }
  return rezultati
}

// ── ICS izvoz ─────────────────────────────────────────────────────────────────
function ustvariICS(dogodki) {
  const vrstice = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//StudyOS//FERI//SL',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
  ]

  const danes = new Date()

  dogodki.filter(d => !d.datum).forEach(d => {
    // Poišči naslednji dan tega tedna
    const targetDay   = d.dan  // 0=Pon, 4=Pet
    const currentDay  = (danes.getDay() + 6) % 7  // 0=Pon
    let daysAhead     = targetDay - currentDay
    if (daysAhead < 0) daysAhead += 7

    const next = new Date(danes)
    next.setDate(danes.getDate() + daysAhead)
    next.setHours(d.ura, 0, 0, 0)

    const end = new Date(next)
    end.setHours(d.ura + d.trajanje, 0, 0, 0)

    const fmt = (dt) => {
      const y = dt.getFullYear()
      const mo = String(dt.getMonth() + 1).padStart(2, '0')
      const day = String(dt.getDate()).padStart(2, '0')
      const h = String(dt.getHours()).padStart(2, '0')
      const m = String(dt.getMinutes()).padStart(2, '0')
      return `${y}${mo}${day}T${h}${m}00`
    }

    vrstice.push(
      'BEGIN:VEVENT',
      `DTSTART:${fmt(next)}`,
      `DTEND:${fmt(end)}`,
      `RRULE:FREQ=WEEKLY`,
      `SUMMARY:${d.naslov.replace(/,/g, '\\,')}`,
      `DESCRIPTION:${d.predmet || ''}`,
      `UID:${d._id || Date.now()}@studyos`,
      `COLOR:${d.barva || '#2563EB'}`,
      'END:VEVENT'
    )
  })

  vrstice.push('END:VCALENDAR')
  return vrstice.join('\r\n')
}

// ── Seznam pogled ─────────────────────────────────────────────────────────────
function SeznmaPogled({ dogodki, predmeti, danesDan, onUredi, onIzbrisi }) {
  return (
    <div className="urnik-seznam">
      {DNEVI.map((dan, i) => {
        if (i > 4 && !dogodki.some(d => d.dan === i)) return null
        const dDogodki = [...dogodki.filter(d => d.dan === i)].sort((a, b) => a.ura - b.ura)
        return (
          <div key={i} className={`urnik-seznam-dan ${i === danesDan ? 'danes' : ''}`}>
            <div className="urnik-seznam-dan-naslov">
              {dan}
              {i === danesDan && <span className="urnik-danes-znacka">Danes</span>}
            </div>
            {dDogodki.length === 0 ? (
              <div className="urnik-seznam-prazen">Ni ur</div>
            ) : (
              dDogodki.map(d => (
                <div
                  key={d._id}
                  className="urnik-seznam-vnos"
                  style={{ borderLeft: `3px solid ${barvaUre(d, predmeti)}`, background: barvaUre(d, predmeti) + '12' }}
                  onClick={() => onUredi(d)}
                >
                  <div className="urnik-seznam-ura">
                    {uraMin(d.ura)}{d.trajanje > 1 || d.datum ? `–${uraMin(d.ura + d.trajanje)}` : ''}
                  </div>
                  <div style={{ flex: 1 }}>
                    <div style={{ fontWeight: 600, fontSize: '0.875rem' }}>{d.naslov}</div>
                    {d.datum ? <div className="urnik-kje">{[d.vrsta, d.prostor, d.izvajalec].filter(Boolean).join(', ')}</div> : d.predmet && (
                      <div style={{ fontSize: '0.72rem', color: 'var(--besedilo3)', marginTop: 2 }}>
                        <Ikona e={predmeti.find(p => p.id === d.predmet)?.ikona} /> {predmeti.find(p => p.id === d.predmet)?.ime ?? d.predmet}
                      </div>
                    )}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                    <span style={{
                      background: barvaUre(d, predmeti) + '33', color: barvaUre(d, predmeti),
                      fontSize: '0.7rem', padding: '2px 8px', borderRadius: 99, fontWeight: 600,
                    }}>{String(Math.round(d.trajanje * 4) / 4).replace('.', ',')}h</span>
                    {!d.datum && <button
                      className="gumb-ikona rdeca"
                      style={{ width: 26, height: 26 }}
                      onClick={e => { e.stopPropagation(); onIzbrisi(d._id, e) }}
                      title="Izbriši"
                    >
                      <i className="ti ti-trash" style={{ fontSize: '0.75rem' }} />
                    </button>}
                  </div>
                </div>
              ))
            )}
          </div>
        )
      })}
    </div>
  )
}

// ── Glavna stran ──────────────────────────────────────────────────────────────
const KRATKO = { predavanja: 'PR', 'računalniške vaje': 'RV', 'laboratorijske vaje': 'LV', 'seminarske vaje': 'SV', 'avditorne vaje': 'AV', 'terenske vaje': 'TV' }

// Ure, ki se prekrivajo, si v dnevu razdelijo širino
function razporedi(ure) {
  const mesta = new Map()
  let skupina = [], konec = 0
  const zakljuci = () => { const n = Math.max(1, ...skupina.map(u => mesta.get(u._id).v + 1)); skupina.forEach(u => { mesta.get(u._id).n = n }); skupina = [] }
  for (const u of [...ure].sort((a, b) => a.dan - b.dan || a.ura - b.ura || b.trajanje - a.trajanje)) {
    const od = u.dan * 24 + u.ura
    if (skupina.length && od >= konec - .01) { zakljuci(); konec = 0 }
    const zasedene = new Set(skupina.filter(o => o.dan * 24 + o.ura + o.trajanje > od + .01).map(o => mesta.get(o._id).v))
    let v = 0; while (zasedene.has(v)) v++
    mesta.set(u._id, { v, n: 1 }); skupina.push(u); konec = Math.max(konec, od + u.trajanje)
  }
  zakljuci()
  return mesta
}

// Ura iz Wise Timetable: samo podrobnosti, ureja jo fakulteta
function UraModal({ ura, onZapri }) {
  const vrste = [['ti-clock', `${new Date(ura.datum).toLocaleDateString('sl-SI', { weekday: 'long', day: 'numeric', month: 'long' })}, ${zapisCasa(ura)}`], ['ti-map-pin', ura.prostor], ['ti-user', ura.izvajalec], ['ti-school', ura.vrsta]]
  return (
    <div className="modal-ozadje" onClick={e => e.target === e.currentTarget && onZapri()}>
      <div className="modal ura-modal">
        <h2 className="modal-naslov">{ura.naslov}</h2>
        {vrste.filter(v => v[1]).map(([i, v]) => <p key={i}><i className={`ti ${i}`} />{v}</p>)}
        <div className="modal-dno"><small>Iz Wise Timetable, osveži se samo.</small><button className="gumb gumb-primarni" onClick={onZapri}>Zapri</button></div>
      </div>
    </div>
  )
}

const visinaUre = t => `calc(${t * 100}% + ${t * 4 - 8}px)`

export default function Urnik() {
  const { predmeti, setStran } = useApp()
  const [vsi, setDogodki] = useState([])
  const [teden, setTeden] = useState(null)   // ponedeljek prikazanega tedna; null = trenutni ali prvi z urami
  const izWise = useMemo(() => vsi.some(d => d.datum), [vsi])
  const pon = useMemo(() => {
    if (teden) return teden
    const ta = ponedeljek(dodajDni(new Date(), new Date().getDay() % 6 ? 0 : 2))
    if (!izWise || vsi.some(d => !d.datum) || ureTedna(vsi, ta).length) return izWise ? ta : ponedeljek()
    const prva = vsi.filter(d => d.datum >= iso(ta)).map(d => d.datum).sort()[0]
    return prva ? ponedeljek(new Date(`${prva}T12:00`)) : ta
  }, [vsi, teden])
  const dogodki = useMemo(() => ureTedna(vsi, pon), [vsi, pon])
  const mesta = useMemo(() => razporedi(dogodki), [dogodki])
  const URE = useMemo(() => { const od = Math.min(8, ...dogodki.map(d => Math.floor(d.ura))), doU = Math.max(17, ...dogodki.map(d => Math.ceil(d.ura + d.trajanje - .01))); return Array.from({ length: doU - od }, (_, i) => i + od) }, [dogodki])
  const dni = DNEVI.slice(0, Math.max(5, ...dogodki.map(d => d.dan + 1)))
  const [nalaga,  setNalaga]  = useState(true)
  const [modal,   setModal]   = useState(null)
  const [pogled,  setPogled]  = useState('mrezica')
  const icsRef = useRef(null)
  const [nova, setNova] = useState(null)
  const mreza = useRef(null)
  useLetUr(mreza, dogodki)

  // Nova ura pade na svoje mesto, sosednje se ob pristanku stresejo
  useLayoutEffect(() => {
    if (!nova || mirno()) return
    const el = mreza.current?.querySelector(`[data-ura="${nova}"]`)
    if (!el) return
    el.style.zIndex = 6
    el.style.animation = 'none'
    el.animate([
      { transform: 'translateY(-46px) rotate(-6deg) scale(1.5)', opacity: 0, boxShadow: '0 60px 60px -20px rgba(10,22,54,.45)', easing: 'cubic-bezier(.5,0,.9,.6)' },
      { opacity: 1, offset: .25 },
      { transform: 'none', boxShadow: '0 0 0 0 rgba(10,22,54,0)', offset: .52, easing: 'ease-out' }, { transform: 'translateY(-9px) rotate(.8deg) scale(1.03)', offset: .7, easing: 'ease-in' },
      { transform: 'none', offset: .86, easing: 'ease-out' }, { transform: 'translateY(-3px)', offset: .93 }, { transform: 'none' },
    ], { duration: 780 }).finished.finally(() => { el.style.zIndex = '' })
    const a = el.getBoundingClientRect()
    for (const o of mreza.current.querySelectorAll('.urnik-dogodek')) {
      const b = o.getBoundingClientRect(), d = Math.hypot(a.left - b.left, a.top - b.top)
      if (o !== el && d < 420) o.animate([{ transform: 'none' }, { transform: `translateY(${7 - d / 70}px)` }, { transform: 'none' }], { duration: 260, delay: 400 + d * .25, easing: 'ease-out' })
    }
    setNova(null)
  }, [nova, dogodki])

  // Ročaj spodaj: ura sledi miški, ob spustu skoči na celo uro
  function raztegni(e, d) {
    e.stopPropagation(); e.preventDefault()
    const rocaj = e.currentTarget, el = rocaj.parentNode, napis = el.querySelector('em')
    const korak = el.parentNode.getBoundingClientRect().height + (parseFloat(getComputedStyle(mreza.current).rowGap) || 0)
    const h0 = el.offsetHeight, y0 = e.clientY
    const meja = Math.min(URE.at(-1) + 1, ...dogodki.filter(o => o.dan === d.dan && o.ura > d.ura).map(o => Math.floor(o.ura))) - d.ura
    let traja = d.trajanje
    rocaj.setPointerCapture(e.pointerId)
    el.classList.add('vlece')
    const ob = p => {
      let h = h0 + p.clientY - y0
      const min = h0 - (d.trajanje - 1) * korak, max = h0 + (meja - d.trajanje) * korak
      if (h > max) h = max + (h - max) * .15; if (h < min) h = min - (min - h) * .15
      el.style.height = `${h}px`
      traja = Math.max(1, Math.min(meja, d.trajanje + Math.round((h - h0) / korak)))
      napis.textContent = `${d.ura}:00 do ${d.ura + traja}:00`
    }
    const konec = p => {
      rocaj.removeEventListener('pointermove', ob); rocaj.removeEventListener('pointerup', konec); rocaj.removeEventListener('pointercancel', konec)
      if (p.type === 'pointercancel') traja = d.trajanje
      const h = el.offsetHeight, cilj = h0 + (traja - d.trajanje) * korak
      napis.textContent = ''
      if (!mirno()) el.animate([{ height: `${h}px` }, { height: `${cilj}px` }], { duration: 300, easing: 'cubic-bezier(.3,1.5,.5,1)' })
      el.style.height = visinaUre(traja)
      el.classList.remove('vlece')
      if (traja === d.trajanje) return
      setDogodki(ds => ds.map(o => o._id === d._id ? { ...o, trajanje: traja } : o))
      posodobiUrniskiVnos(d._id, { trajanje: traja })
    }
    rocaj.addEventListener('pointermove', ob); rocaj.addEventListener('pointerup', konec); rocaj.addEventListener('pointercancel', konec)
  }

  useEffect(() => {
    pridobiUrnik().then(setDogodki).finally(() => setNalaga(false))
  }, [])

  function premakni(n) {
    if (!n) return setTeden(ponedeljek())
    const nov = dodajDni(pon, n)
    if (!mirno()) mreza.current?.closest('.urnik-ovoj').animate([{ transform: `translateX(${n * 9}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.23,1,.32,1)' })
    setTeden(nov)
  }

  async function uvozICS(e) {
    const file = e.target.files?.[0]
    if (!file) return
    e.target.value = ''
    try {
      const besedilo = await file.text()
      const uvozeni  = parseICS(besedilo)
      if (uvozeni.length === 0) { prikaziObvestilo('Ni najdenih dogodkov v .ics datoteki', 'napaka'); return }
      let dodanih = 0
      for (const d of uvozeni) {
        const nov = await ustvariUrniskiVnos(d)
        if (nov) { setDogodki(ds => [...ds, nov]); dodanih++ }
      }
      prikaziObvestilo(`Uvoženo ${dodanih} ur iz urnika`, 'uspeh')
    } catch { prikaziObvestilo('Napaka pri branju .ics datoteke', 'napaka') }
  }

  function izvozICS() {
    const vsebina = ustvariICS(dogodki)
    const blob = new Blob([vsebina], { type: 'text/calendar;charset=utf-8' })
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href = url; a.download = 'studyos-urnik.ics'
    document.body.appendChild(a); a.click()
    document.body.removeChild(a); URL.revokeObjectURL(url)
    prikaziObvestilo('Urnik izvožen kot .ics', 'uspeh')
  }

  async function shrani(obrazec) {
    if (modal?._id) {
      const posodobljen = await posodobiUrniskiVnos(modal._id, obrazec)
      if (posodobljen) {
        setDogodki(ds => ds.map(d => d._id === posodobljen._id ? posodobljen : d))
        prikaziObvestilo('Ura posodobljena', 'uspeh')
      }
    } else {
      const nov = await ustvariUrniskiVnos(obrazec)
      if (nov) {
        setNova(nov._id)
        setDogodki(ds => [...ds, nov])
        prikaziObvestilo('Ura dodana v urnik', 'uspeh')
      }
    }
  }

  async function izbrisi(id, e) {
    e.stopPropagation()
    if (!confirm('Izbriši to uro iz urnika?')) return
    const ok = await izbrisiUrniskiVnos(id)
    if (ok) {
      setDogodki(ds => ds.filter(d => d._id !== id))
      prikaziObvestilo('Ura izbrisana', 'uspeh')
    }
  }

  // Mapa: `${dan}-${ura}` → ure, ki se začnejo v tej vrstici
  const mapaZacetkov = {}
  dogodki.forEach(d => (mapaZacetkov[`${d.dan}-${Math.floor(d.ura)}`] ??= []).push(d))
  const zasedeno = (dan, ura) => dogodki.some(d => d.dan === dan && d.ura < ura + 1 && d.ura + d.trajanje > ura)
  const danesDan = iso(pon) === iso(ponedeljek()) ? danTedna(new Date()) : -1

  return (
    <Stran
      naslov="Urnik"
      povzetek={dogodki.length ? `${oblika(Math.round(dogodki.reduce((a, d) => a + (d.trajanje || 1), 0)), 'ura', 'uri', 'ure', 'ur')} ${izWise ? 'v tem tednu' : 'na teden'}. Klikni prazno polje za novo uro.` : izWise ? 'V tem tednu ni ur.' : 'Klikni prazno polje in dodaj prvo uro.'}
      className="urnik"
      orodja={<>
        <input ref={icsRef} type="file" accept=".ics" style={{ display: 'none' }} onChange={uvozICS} />
        <Preklop izbrano={pogled} izberi={setPogled} moznosti={[{ k: 'mrezica', l: 'Teden', ikona: 'ti-layout-grid' }, { k: 'seznam', l: 'Seznam', ikona: 'ti-list' }]} />
        {izWise && <span className="urnik-teden">
          <button onClick={() => premakni(-7)} aria-label="Prejšnji teden"><i className="ti ti-chevron-left" /></button>
          <button className="kateri" onClick={() => premakni(0)} title="Na trenutni teden">{dodajDni(pon, 0).toLocaleDateString('sl-SI', { day: 'numeric', month: 'numeric' })} do {dodajDni(pon, dni.length - 1).toLocaleDateString('sl-SI', { day: 'numeric', month: 'numeric' })}</button>
          <button onClick={() => premakni(7)} aria-label="Naslednji teden"><i className="ti ti-chevron-right" /></button>
        </span>}
        {!izWise && <button className="gumb gumb-sekundarni" onClick={() => { sessionStorage.setItem('studyos-nast', 'povezave'); setStran('nastavitve') }}><i className="ti ti-plug-connected" /> Wise Timetable</button>}
        {!izWise && <button className="gumb gumb-sekundarni" onClick={() => icsRef.current?.click()} title="Uvozi urnik iz datoteke .ics"><i className="ti ti-calendar-up" /> Uvozi</button>}
        {dogodki.some(d => !d.datum) && <button className="gumb gumb-sekundarni" onClick={izvozICS} title="Izvozi urnik v datoteko .ics"><i className="ti ti-calendar-down" /> Izvozi</button>}
        <button className="gumb gumb-primarni" onClick={() => setModal({})}><i className="ti ti-plus" /> Dodaj uro</button>
      </>}
    >
      <section>

      {nalaga ? <div className="nalagalnik" /> : pogled === 'seznam' ? (
        <SeznmaPogled
          dogodki={dogodki}
          predmeti={predmeti}
          danesDan={danesDan}
          onUredi={setModal}
          onIzbrisi={izbrisi}
        />
      ) : (
        <div className="urnik-ovoj">
          <div className="urnik-mrezica" ref={mreza} style={{ '--dni': dni.length, '--vrst': URE.length }}>
            {/* Glava */}
            <div />
            {dni.map((d, i) => (
              <div key={d} className={`urnik-glava-celica ${i === danesDan ? 'danes' : ''}`}>
                {d}{izWise && <small>{dodajDni(pon, i).getDate()}.</small>}
              </div>
            ))}

            {/* Vrstice ur */}
            {URE.map(ura => (
              <>
                <div key={`t-${ura}`} className="urnik-ura-oznaka">{ura}:00</div>
                {dni.map((_, dan) => (
                  <div key={`${dan}-${ura}`} className="urnik-celica" onClick={() => !zasedeno(dan, ura) && dan < 5 && setModal({ dan, ura })}>
                    {mapaZacetkov[`${dan}-${ura}`]?.map(d => {
                      const { v, n } = mesta.get(d._id), f = d.ura - ura
                      return (
                        <div
                          key={d._id}
                          className={`urnik-dogodek${n > 1 || d.trajanje <= 1 ? ' ozek' : ''}${d.trajanje <= 1 ? ' kratek' : d.trajanje <= 2 && URE.length > 10 ? ' nizek' : ''}`}
                          data-ura={d._id} data-dan={dan}
                          title={d.datum ? [d.naslov, d.vrsta, zapisCasa(d), d.prostor].filter(Boolean).join(', ') : undefined}
                          style={{
                            '--n': dan * 1.6 + (ura - 8) * .7,
                            background: barvaUre(d, predmeti),
                            height: visinaUre(d.trajanje),
                            ...(f && { top: `calc(${f * 100}% + ${f * 4 + 2}px)` }),
                            ...(n > 1 && { left: `calc(${v / n * 100}% + 2px)`, right: `calc(${(n - v - 1) / n * 100}% + 2px)` }),
                          }}
                          onClick={e => { e.stopPropagation(); setModal(d) }}
                        >
                          <span>{d.naslov}</span>
                          {d.datum ? <span className="urnik-dogodek-predmet">{[d.prostor?.replace(/^\([^)]*\)\s*/, ''), n > 1 ? KRATKO[d.vrsta] || d.vrsta : d.vrsta].filter(Boolean).join(', ')}</span> : d.predmet && (
                            <span className="urnik-dogodek-predmet">{predmeti.find(p => p.id === d.predmet)?.ime ?? d.predmet}</span>
                          )}
                          {!d.datum && <>
                            <button className="urnik-brisanje" onClick={e => izbrisi(d._id, e)} title="Izbriši">✕</button>
                            <em />
                            <i className="urnik-rocaj" title="Povleci za daljšo uro" onPointerDown={e => raztegni(e, d)} onClick={e => e.stopPropagation()} />
                          </>}
                        </div>
                      )
                    })}
                  </div>
                ))}
              </>
            ))}
          </div>
        </div>
      )}

      {modal?.datum ? <UraModal ura={modal} onZapri={() => setModal(null)} /> : modal !== null && (
        <DogodekModal
          dogodek={modal._id ? modal : (modal.dan !== undefined ? { ...PRAZEN_OBRAZEC, dan: modal.dan, ura: modal.ura } : null)}
          onZapri={() => setModal(null)}
          onShrani={shrani}
          predmeti={predmeti}
        />
      )}
      </section>
    </Stran>
  )
}
