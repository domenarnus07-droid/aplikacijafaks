// © 2026 Domen Arnuš. Vse pravice pridržane.
import Ikona from '../components/Ikona.jsx'
import { useState, useEffect } from 'react'
import { useApp } from '../App.jsx'
import Stran, { Preklop } from '../components/Stran.jsx'

function beriLS(k) { try { return JSON.parse(localStorage.getItem(k) || '[]') } catch { return [] } }

const IME_DNI     = ['Pon', 'Tor', 'Sre', 'Čet', 'Pet', 'Sob', 'Ned']
const IME_MESECEV = ['Januar', 'Februar', 'Marec', 'April', 'Maj', 'Junij',
                     'Julij', 'Avgust', 'September', 'Oktober', 'November', 'December']

function enakaDan(a, b) {
  return a.getFullYear() === b.getFullYear() &&
         a.getMonth()    === b.getMonth()    &&
         a.getDate()     === b.getDate()
}

function zacetekTedna(d) {
  const k = new Date(d); k.setHours(0, 0, 0, 0)
  const dn = k.getDay()
  k.setDate(k.getDate() - (dn === 0 ? 6 : dn - 1))
  return k
}

export default function Koledar() {
  const { predmeti } = useApp()
  const danes = new Date(); danes.setHours(0, 0, 0, 0)

  const [mesec,      setMesec]      = useState(() => new Date(danes.getFullYear(), danes.getMonth(), 1))
  const [teden,      setTeden]      = useState(() => zacetekTedna(danes))
  const [pogled,     setPogled]     = useState('mesec')
  const [izbraniDan, setIzbraniDan] = useState(null)
  const [izpiti,     setIzpiti]     = useState([])
  const [naloge,     setNaloge]     = useState([])

  useEffect(() => {
    setIzpiti(beriLS('studyos-izpiti'))
    setNaloge(beriLS('studyos-local-naloge'))
  }, [])

  function dogodkiZaDan(dan) {
    const iso = `${dan.getFullYear()}-${String(dan.getMonth() + 1).padStart(2, '0')}-${String(dan.getDate()).padStart(2, '0')}`
    return {
      izpiti: izpiti.filter(i => i.datum?.slice(0, 10) === iso && !i.opravljeno),
      naloge: naloge.filter(n => n.rok?.slice(0, 10) === iso && !n.opravljeno),
    }
  }

  // ── Generiranje dni ────────────────────────────────────────────────────────
  function dniMeseca() {
    const y = mesec.getFullYear(), m = mesec.getMonth()
    const zac = zacetekTedna(new Date(y, m, 1))
    return Array.from({ length: 42 }, (_, i) => {
      const d = new Date(zac); d.setDate(d.getDate() + i); return d
    })
  }

  function dniTedna() {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(teden); d.setDate(d.getDate() + i); return d
    })
  }

  const dnevi = pogled === 'mesec' ? dniMeseca() : dniTedna()

  function navNazaj() {
    if (pogled === 'mesec') setMesec(m => new Date(m.getFullYear(), m.getMonth() - 1, 1))
    else setTeden(t => { const n = new Date(t); n.setDate(n.getDate() - 7); return n })
  }
  function navNaprej() {
    if (pogled === 'mesec') setMesec(m => new Date(m.getFullYear(), m.getMonth() + 1, 1))
    else setTeden(t => { const n = new Date(t); n.setDate(n.getDate() + 7); return n })
  }

  function naslovObdobja() {
    if (pogled === 'mesec') return `${IME_MESECEV[mesec.getMonth()]} ${mesec.getFullYear()}`
    const konec = new Date(teden); konec.setDate(konec.getDate() + 6)
    return `${teden.toLocaleDateString('sl-SI', { day: 'numeric', month: 'short' })} – ${konec.toLocaleDateString('sl-SI', { day: 'numeric', month: 'short', year: 'numeric' })}`
  }

  const danesIso = new Date().toLocaleDateString('sv-SE')
  const izbraniRoki = izbraniDan ? dogodkiZaDan(izbraniDan) : { izpiti: izpiti.filter(i => !i.opravljeno && i.datum >= danesIso), naloge: naloge.filter(n => !n.opravljeno && n.rok?.slice(0, 10) >= danesIso) }
  const seznamRokov = [
    ...izbraniRoki.izpiti.map(x => ({ id: x._id, ime: x.naziv, datum: x.datum, predmet: x.predmet, izpit: true })),
    ...izbraniRoki.naloge.map(x => ({ id: x._id || x.id, ime: x.besedilo, datum: x.rok, predmet: x.predmet })),
  ].sort((a, b) => a.datum.localeCompare(b.datum)).slice(0, 12)

  return (
    <Stran
      naslov="Koledar rokov"
      povzetek={naslovObdobja()}
      className="koledar"
      stolpci="dva"
      orodja={<>
        <button className="gumb-ikona" aria-label="Nazaj" onClick={navNazaj}><i className="ti ti-chevron-left" /></button>
        <button className="gumb-ikona" aria-label="Naprej" onClick={navNaprej}><i className="ti ti-chevron-right" /></button>
        <Preklop izbrano={pogled} izberi={setPogled} moznosti={[{ k: 'mesec', l: 'Mesec' }, { k: 'teden', l: 'Teden' }]} />
      </>}
    >
      <section>

        <div className="koledar-mreza" data-pogled={pogled}>
          {IME_DNI.map(d => <span key={d}>{d}</span>)}
          {dnevi.map(dan => {
            const { izpiti: iz, naloge: nl } = dogodkiZaDan(dan)
            const izbran = izbraniDan && enakaDan(dan, izbraniDan)
            const roki = [...iz.map(x => ({ id: x._id, ime: x.naziv, izpit: true, predmet: x.predmet })), ...nl.map(x => ({ id: x._id || x.id, ime: x.besedilo, predmet: x.predmet }))]
            const vidnih = pogled === 'mesec' ? 2 : 8
            return (
              <button key={+dan} aria-pressed={!!izbran} className={`${enakaDan(dan, danes) ? 'danes' : ''} ${pogled === 'mesec' && dan.getMonth() !== mesec.getMonth() ? 'drug' : ''}`} onClick={() => setIzbraniDan(izbran ? null : new Date(dan))}>
                <b>{dan.getDate()}</b>
                {roki.slice(0, vidnih).map(x => <span key={x.id} className={x.izpit ? 'izpit' : ''} style={{ '--b': predmeti.find(p => p.id === x.predmet)?.barva || 'var(--modra)' }} title={x.ime}>{x.ime}</span>)}
                {roki.length > vidnih && <small>in še {roki.length - vidnih}</small>}
              </button>
            )
          })}
        </div>
      </section>
      <section>
        <h2>{izbraniDan ? izbraniDan.toLocaleDateString('sl-SI', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase()) : 'Prihaja'}</h2>
        {seznamRokov.length === 0 && <p className="tiho">{izbraniDan ? 'Ta dan ni rokov.' : 'Ni prihajajočih rokov. Dodaš jih na straneh Naloge in Izpiti.'}</p>}
        {seznamRokov.map(x => {
          const pred = predmeti.find(p => p.id === x.predmet)
          return (
            <div key={x.id} className="danes-rok">
              <i className={`ti ${x.izpit ? 'ti-school' : 'ti-circle-check'}`} title={x.izpit ? 'Izpit' : 'Naloga'} style={{ color: pred?.barva }} />
              <span className="danes-naziv">{x.ime}</span>
              <span className="danes-cez">{new Date(x.datum).toLocaleDateString('sl-SI', { day: 'numeric', month: 'short' })}</span>
            </div>
          )
        })}
      </section>
    </Stran>
  )
}
