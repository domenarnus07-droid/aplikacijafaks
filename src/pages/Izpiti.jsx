// © 2026 Domen Arnuš. Vse pravice pridržane.
import { Tabla } from '../animacije.jsx'
import { udariZig } from '../vstop.jsx'
import Ikona from '../components/Ikona.jsx'
import { useState, useEffect, useRef } from 'react'
import { prikaziObvestilo } from '../toast.js'
import { useApp } from '../App.jsx'
import { aiNacrtUcenja } from '../api.js'
import Stran, { Preklop, oblika } from '../components/Stran.jsx'

const KLJUC = 'studyos-izpiti'

function genId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID
    ? crypto.randomUUID()
    : `lok-${Math.random().toString(36).slice(2)}-${Date.now()}`
}
function beriLS() { try { return JSON.parse(localStorage.getItem(KLJUC) || '[]') } catch { return [] } }
function shraniLS(v) { try { localStorage.setItem(KLJUC, JSON.stringify(v)) } catch {} }

function steviloDni(datumStr) {
  if (!datumStr) return null
  const d = new Date(datumStr)
  d.setHours(0, 0, 0, 0)
  const danes = new Date()
  danes.setHours(0, 0, 0, 0)
  return Math.round((d - danes) / 86400000)
}

const kdaj = n => n < 0 ? `pred ${oblika(-n, 'dnevom', 'dnevoma', 'dnevi', 'dnevi')}` : n === 0 ? 'danes' : n === 1 ? 'jutri' : `čez ${oblika(n, 'dan', 'dneva', 'dni', 'dni')}`

function barvaOdstevanja(dni) {
  if (dni < 0) return 'var(--besedilo3)'
  if (dni === 0) return 'var(--rdeca)'
  if (dni < 7) return 'var(--rdeca)'
  if (dni < 14) return 'var(--rumena)'
  return 'var(--zelena)'
}

function OcenaModal({ izpit, predmeti, onZapri, onShrani }) {
  const pred = predmeti.find(p => p.id === izpit.predmet)
  const [ocena, setOcena] = useState(izpit.ocena || '')

  function shrani() {
    if (!ocena) return
    // Dodaj v studyos-ocene localStorage
    try {
      const ocene = JSON.parse(localStorage.getItem('studyos-ocene') || '[]')
      const novaOcena = {
        id: Date.now().toString(36),
        predmet: izpit.predmet || '',
        predmetIme: pred?.ime || izpit.naziv,
        ocena: parseFloat(ocena),
        naziv: izpit.naziv,
        datum: new Date().toISOString().slice(0, 10),
        tip: 'izpit',
      }
      ocene.push(novaOcena)
      localStorage.setItem('studyos-ocene', JSON.stringify(ocene))
    } catch {}
    onShrani(izpit._id, parseFloat(ocena))
    prikaziObvestilo(`Ocena ${ocena} shranjena`, 'uspeh')
    onZapri()
  }

  return (
    <div className="modal-ozadje" onClick={e => e.target === e.currentTarget && onZapri()}>
      <div className="modal" style={{ maxWidth: 360 }}>
        <h2 className="modal-naslov">
          <i className="ti ti-star" style={{ color: 'var(--rumena)' }} /> Vpiši oceno
        </h2>
        <div style={{ marginBottom: 16 }}>
          <div style={{ fontWeight: 600, marginBottom: 4 }}>{izpit.naziv}</div>
          {pred && <div style={{ fontSize: '0.8rem', color: pred.barva }}><Ikona e={pred.ikona} /> {pred.ime}</div>}
        </div>
        <div style={{ marginBottom: 20 }}>
          <label style={{ fontSize: '0.8rem', color: 'var(--besedilo3)', display: 'block', marginBottom: 8 }}>
            Ocena (1–10)
          </label>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {[1,2,3,4,5,6,7,8,9,10].map(o => (
              <button key={o} onClick={() => setOcena(o)} style={{
                width: 42, height: 42, borderRadius: 8, fontWeight: 700, fontSize: '1rem',
                border: `2px solid ${ocena == o ? 'var(--modra)' : 'var(--rob)'}`,
                background: ocena == o ? 'var(--modra)' : 'transparent',
                color: ocena == o ? '#fff' : 'var(--besedilo1)',
                cursor: 'pointer',
              }}>{o}</button>
            ))}
          </div>
        </div>
        <div className="modal-dno">
          <button className="gumb gumb-sekundarni" onClick={onZapri}>Prekliči</button>
          <button className="gumb gumb-primarni" onClick={shrani} disabled={!ocena}>
            <i className="ti ti-check" /> Shrani oceno
          </button>
        </div>
      </div>
    </div>
  )
}

function AiNacrtModal({ izpit, predmeti, onZapri }) {
  const pred = predmeti.find(p => p.id === izpit.predmet)
  const [nacrt, setNacrt]   = useState('')
  const [nalaga, setNalaga] = useState(true)

  useEffect(() => {
    aiNacrtUcenja(izpit, pred?.ime || '')
      .then(setNacrt)
      .catch(e => setNacrt(`**Napaka:** ${e.message}`))
      .finally(() => setNalaga(false))
  }, [])

  return (
    <div className="modal-ozadje" onClick={e => e.target === e.currentTarget && onZapri()}>
      <div className="modal" style={{ maxWidth: 620, maxHeight: '80vh', display: 'flex', flexDirection: 'column' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
          <div>
            <div className="modal-naslov" style={{ margin: 0 }}><Ikona e="🗓️" /> AI učni načrt</div>
            <div style={{ fontSize: '0.78rem', color: 'var(--besedilo3)', marginTop: 3 }}>{izpit.naziv}</div>
          </div>
          <button className="gumb-ikona" onClick={onZapri}><i className="ti ti-x" /></button>
        </div>
        <div style={{ flex: 1, overflowY: 'auto', paddingRight: 4 }}>
          {nalaga
            ? <div style={{ display: 'flex', justifyContent: 'center', padding: 40 }}><div className="nalagalnik" /></div>
            : <div
                className="predogled-vsebina"
                style={{ fontSize: '0.88rem', lineHeight: 1.7 }}
                dangerouslySetInnerHTML={{ __html: nacrt.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\n/g, '<br/>').replace(/## (.+)/g, '<h3>$1</h3>').replace(/- (.+)/g, '<li>$1</li>') }}
              />
          }
        </div>
        <div className="modal-dno">
          <button className="gumb gumb-sekundarni" onClick={() => { navigator.clipboard?.writeText(nacrt); prikaziObvestilo('Kopirano', 'uspeh') }}>
            <i className="ti ti-copy" /> Kopiraj
          </button>
          <button className="gumb gumb-primarni" onClick={onZapri}>Zapri</button>
        </div>
      </div>
    </div>
  )
}

function IzpitKartica({ izpit, predmeti, onPreklopi, onIzbrisi, onVpiziOceno }) {
  const pred = predmeti.find(p => p.id === izpit.predmet)
  const dni = steviloDni(izpit.datum)
  const [nacrtOdprt,  setNacrtOdprt]  = useState(false)
  const [ocenaOdprt,  setOcenaOdprt]  = useState(false)

  return (
    <div className={`izpit-vrsta ${izpit.opravljeno ? 'opravljen' : ''}`}>
      <button className="danes-kljukica" aria-pressed={!!izpit.opravljeno} aria-label={izpit.opravljeno ? 'Označi kot neopravljen' : 'Označi kot opravljen'} onClick={async e => { if (!izpit.opravljeno) await udariZig(e.currentTarget.parentNode); onPreklopi(izpit._id) }}><i className="ti ti-check" /></button>
      <time>
        <b>{new Date(izpit.datum).getDate()}</b>
        {new Date(izpit.datum).toLocaleDateString('sl-SI', { month: 'short' })}
      </time>
      <div className="izpit-opis">
        <b>{izpit.naziv}</b>
        <p>{pred && <span><i className="pika" style={{ background: pred.barva }} /> {pred.ime}</span>}{izpit.lokacija && <span>{izpit.lokacija}</span>}{izpit.opomba && <span>{izpit.opomba}</span>}</p>
      </div>
      {izpit.opravljeno
        ? <><span className="zig mali">OPRAVLJENO</span>{izpit.ocena ? <span className="izpit-ocena">{izpit.ocena}</span> : <button className="gumb gumb-sekundarni" onClick={() => setOcenaOdprt(true)}>Vpiši oceno</button>}</>
        : <>
            <span className="izpit-dni" style={{ color: dni >= 0 && dni < 7 ? 'var(--rdeca)' : undefined }}>{dni > 1 ? <>čez <Tabla v={dni} zamik={260} className={dni < 7 ? 'nujna' : ''} /> {oblika(dni, 'dan', 'dneva', 'dni', 'dni').replace(/^\d+\s*/, '')}</> : kdaj(dni)}</span>
            <button className="gumb gumb-sekundarni" onClick={() => setNacrtOdprt(true)} title="Umetna inteligenca pripravi načrt učenja do izpita"><i className="ti ti-sparkles" /> Načrt</button>
          </>}
      <button className="gumb-ikona rdeca" aria-label="Izbriši izpit" onClick={() => onIzbrisi(izpit._id)}><i className="ti ti-trash" /></button>
      {nacrtOdprt && <AiNacrtModal izpit={izpit} predmeti={predmeti} onZapri={() => setNacrtOdprt(false)} />}
      {ocenaOdprt && <OcenaModal izpit={izpit} predmeti={predmeti} onZapri={() => setOcenaOdprt(false)}
        onShrani={(id, ocena) => onVpiziOceno?.(id, ocena)} />}
    </div>
  )
}

// Časovnica: naslednjih deset tednov z oznakami izpitov
function Tedni({ izpiti, predmeti }) {
  const TEDNOV = 10, zacetek = new Date()
  zacetek.setHours(0, 0, 0, 0)
  const vidni = izpiti.filter(iz => !iz.opravljeno).map(iz => ({ ...iz, n: steviloDni(iz.datum) })).filter(iz => iz.n >= 0 && iz.n < TEDNOV * 7).sort((a, b) => a.n - b.n)
  // Kjer so izpiti blizu skupaj, gre prejšnji nižje, da se napisi ne prekrivajo
  for (let i = vidni.length - 2; i >= 0; i--) {
    const x = iz => iz.n / (TEDNOV * 7) * 100
    vidni[i].vrsta = x(vidni[i + 1]) - x(vidni[i]) < 16 ? (vidni[i + 1].vrsta || 0) + 1 : 0
  }
  const vrst = Math.min(3, 1 + Math.max(0, ...vidni.map(iz => iz.vrsta || 0)))
  return (
    <div className="tedni" style={{ height: vidni.length ? 12 + vrst * 42 : 8 }}>
      {Array.from({ length: TEDNOV }, (_, i) => {
        const d = new Date(zacetek); d.setDate(d.getDate() + i * 7)
        return <span key={i} style={{ left: `${i * 100 / TEDNOV}%` }}>{i ? d.toLocaleDateString('sl-SI', { day: 'numeric', month: 'short' }) : 'danes'}</span>
      })}
      {vidni.map(iz => {
        const x = iz.n / (TEDNOV * 7) * 100, vrsta = iz.vrsta || 0
        return (
          <div key={iz._id} title={`${iz.naziv}, ${kdaj(iz.n)}`} className={x > 84 ? 'levo' : ''} style={{ left: `${x}%`, paddingTop: 10 + Math.min(vrsta, 2) * 42, '--b': predmeti.find(p => p.id === iz.predmet)?.barva || '#8DB4FF' }}>
            {vrsta < 3 && <><b>{iz.naziv}</b><small>{kdaj(iz.n)}</small></>}
          </div>
        )
      })}
    </div>
  )
}

// ── Opomniki ──────────────────────────────────────────────────────────────────
function preveriOpomnikeDanes(izpiti) {
  if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
  const kljucDanes = `studyos-opomnik-${new Date().toISOString().slice(0, 10)}`
  if (localStorage.getItem(kljucDanes)) return
  const danes = new Date(); danes.setHours(0, 0, 0, 0)
  const kmalu = izpiti.filter(iz => {
    if (iz.opravljeno) return false
    const dni = steviloDni(iz.datum)
    return dni !== null && dni >= 0 && dni <= 7
  })
  if (kmalu.length > 0) {
    kmalu.forEach(iz => {
      const dni = steviloDni(iz.datum)
      new Notification(`Izpit kmalu: ${iz.naziv}`, {
        body: dni === 0 ? 'DANES!' : `Čez ${dni} ${dni === 1 ? 'dan' : 'dni'}`,
        tag: `izpit-${iz._id}`,
      })
    })
    localStorage.setItem(kljucDanes, '1')
  }
}

export default function Izpiti() {
  const { predmeti } = useApp()
  const [izpiti, setIzpiti] = useState(beriLS)
  const [filter, setFilter] = useState('prihodnji')
  const [notifDovoljenje, setNotifDovoljenje] = useState(
    () => typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'
  )

  useEffect(() => {
    preveriOpomnikeDanes(izpiti)
  }, [izpiti])

  async function zahtevajOpomnik() {
    if (typeof Notification === 'undefined') { prikaziObvestilo('Brskalnik ne podpira obvestil', 'napaka'); return }
    const rez = await Notification.requestPermission()
    setNotifDovoljenje(rez)
    if (rez === 'granted') {
      prikaziObvestilo('Obvestila omogočena', 'uspeh')
      preveriOpomnikeDanes(izpiti)
    }
  }
  const nazivRef = useRef(null)
  const [novNaziv, setNovNaziv] = useState('')
  const [novPredmet, setNovPredmet] = useState(predmeti[0]?.id || '')
  const [novDatum, setNovDatum] = useState('')
  const [novLokacija, setNovLokacija] = useState('')
  const [novOpomba, setNovOpomba] = useState('')

  function dodaj() {
    if (!novNaziv.trim()) { prikaziObvestilo('Vnesi naziv izpita', 'napaka'); return }
    if (!novDatum) { prikaziObvestilo('Izberi datum izpita', 'napaka'); return }
    const nov = {
      _id: genId(),
      predmet: novPredmet,
      naziv: novNaziv.trim(),
      datum: novDatum,
      lokacija: novLokacija.trim(),
      opomba: novOpomba.trim(),
      opravljeno: false,
    }
    const novi = [...izpiti, nov].sort((a, b) => a.datum.localeCompare(b.datum))
    setIzpiti(novi); shraniLS(novi)
    setNovNaziv(''); setNovDatum(''); setNovLokacija(''); setNovOpomba('')
    prikaziObvestilo('Izpit dodan', 'uspeh')
  }

  function preклоpiOpravljeno(id) {
    const novi = izpiti.map(iz => iz._id === id ? { ...iz, opravljeno: !iz.opravljeno } : iz)
    setIzpiti(novi); shraniLS(novi)
  }

  function izbrisi(id) {
    if (!confirm('Izbriši izpit?')) return
    const novi = izpiti.filter(iz => iz._id !== id)
    setIzpiti(novi); shraniLS(novi)
    prikaziObvestilo('Izpit izbrisan', 'uspeh')
  }

  function vpiziOceno(id, ocena) {
    const novi = izpiti.map(iz => iz._id === id ? { ...iz, ocena } : iz)
    setIzpiti(novi); shraniLS(novi)
  }

  const naslednji = izpiti.filter(iz => !iz.opravljeno && steviloDni(iz.datum) >= 0).sort((a, b) => a.datum.localeCompare(b.datum))[0]
  const doIzpita = naslednji ? steviloDni(naslednji.datum) : 0
  const predNasl = naslednji && predmeti.find(p => p.id === naslednji.predmet)
  const danes = new Date().toISOString().slice(0, 10)
  const filtrirani = izpiti.filter(iz => {
    if (filter === 'prihodnji') return iz.datum >= danes && !iz.opravljeno
    if (filter === 'pretekli')  return iz.datum < danes || iz.opravljeno
    return true
  })

  return (
    <Stran
      naslov="Izpiti"
      povzetek={naslednji
        ? <span className="izpit-odstevanje">
            <Tabla className={`velika ${doIzpita < 7 ? 'nujna' : ''}`} v={String(doIzpita).padStart(2, '0')} zamik={120} />
            <span>{doIzpita ? <>{oblika(doIzpita, 'dan', 'dneva', 'dni', 'dni').replace(/^\d+\s*/, '')} do izpita</> : 'danes je izpit'}<b>{naslednji.naziv}{predNasl ? `, ${predNasl.ime}` : ''}{naslednji.lokacija ? `, ${naslednji.lokacija}` : ''}</b></span>
          </span>
        : 'Vpiši prvi izpit in začne se odštevanje.'}
      className="izpiti"
      stolpci="dva"
      orodja={<>
        {notifDovoljenje === 'default' && <button className="gumb gumb-sekundarni" onClick={zahtevajOpomnik}><i className="ti ti-bell" /> Vklopi opomnike</button>}
        {notifDovoljenje === 'granted' && <span className="postavitev-stanje"><i className="ti ti-bell-check" /> Opomniki so vklopljeni</span>}
      </>}
      pas={<Tedni izpiti={izpiti} predmeti={predmeti} />}
    >
      <section>
        <div className="vrsta-orodij">
          <Preklop oznaka="Prikaži" izbrano={filter} izberi={setFilter} moznosti={[{ k: 'prihodnji', l: 'Prihodnji' }, { k: 'pretekli', l: 'Pretekli' }, { k: 'vsi', l: 'Vsi' }]} />
        </div>
      {filtrirani.length === 0 ? (
        <div className="prazno">
          <b>{filter === 'pretekli' ? 'Preteklih izpitov še ni.' : 'Ni vpisanih izpitov.'}</b>
          <p>Vpiši naziv in datum. Izpit se pokaže na časovnici zgoraj, na strani Danes in v koledarju.</p>
          <button className="gumb gumb-sekundarni" onClick={() => nazivRef.current?.focus()}>Vpiši izpit</button>
        </div>
      ) : (
        <div>
          {filtrirani.map(iz => (
            <IzpitKartica
              key={iz._id}
              izpit={iz}
              predmeti={predmeti}
              onPreklopi={preклоpiOpravljeno}
              onIzbrisi={izbrisi}
              onVpiziOceno={vpiziOceno}
            />
          ))}
        </div>
      )}
      </section>
      <section>
        <form className="obrazec" onSubmit={e => { e.preventDefault(); dodaj() }}>
          <h2>Nov izpit</h2>
          <label>Naziv<input ref={nazivRef} className="vhod" value={novNaziv} onChange={e => setNovNaziv(e.target.value)} placeholder="Pisni izpit" /></label>
          <label>Predmet<select className="vhod izbira" value={novPredmet} onChange={e => setNovPredmet(e.target.value)}>{predmeti.map(p => <option key={p.id} value={p.id}>{p.ime}</option>)}</select></label>
          <div className="obrazec-par">
            <label>Datum<input className="vhod" type="date" value={novDatum} onChange={e => setNovDatum(e.target.value)} /></label>
            <label>Prostor<input className="vhod" value={novLokacija} onChange={e => setNovLokacija(e.target.value)} placeholder="Učilnica" /></label>
          </div>
          <label>Opomba<input className="vhod" value={novOpomba} onChange={e => setNovOpomba(e.target.value)} placeholder="Snov, dovoljeni pripomočki" /></label>
          <button className="gumb gumb-primarni">Dodaj izpit</button>
        </form>
      </section>
    </Stran>
  )
}
