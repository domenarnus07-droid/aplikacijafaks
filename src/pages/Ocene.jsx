// © 2026 Domen Arnuš. Vse pravice pridržane.
import Ikona from '../components/Ikona.jsx'
import { useState, useRef, useLayoutEffect } from 'react'
import { prikaziObvestilo } from '../toast.js'
import { useApp } from '../App.jsx'
import { Kolesca, poletiOcena } from '../animacije.jsx'
import Stran, { Stevilke, Stolpci, oblika } from '../components/Stran.jsx'

const KLJUC = 'studyos-ocene'
const KLJUC_FORMULE = 'studyos-oc-formule'

function genId() {
  return typeof crypto !== 'undefined' && crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2)
}
function beriFormule() { try { return JSON.parse(localStorage.getItem(KLJUC_FORMULE) || '[]') } catch { return [] } }
function shraniFormule(f) { try { localStorage.setItem(KLJUC_FORMULE, JSON.stringify(f)) } catch {} }

function OcenaKalkulator({ predmeti }) {
  const [odprt, setOdprt] = useState(() => innerWidth > 1180)
  const [komponente, setKomponente] = useState([
    { id: genId(), ime: 'Kolokvij 1', utez: 25, dosezeno: '' },
    { id: genId(), ime: 'Kolokvij 2', utez: 25, dosezeno: '' },
    { id: genId(), ime: 'Izpit',      utez: 50, dosezeno: '' },
  ])
  const [imeShranjene, setImeShranjene] = useState('')
  const [shranjeneFormule, setShranjeneFormule] = useState(beriFormule)
  const [ciljnaOcena, setCiljnaOcena] = useState(60)

  function posodobiKomponento(id, polje, vrednost) {
    setKomponente(prev => prev.map(k => k.id === id ? { ...k, [polje]: vrednost } : k))
  }
  function dodajKomponento() {
    setKomponente(prev => [...prev, { id: genId(), ime: 'Nova komponenta', utez: 0, dosezeno: '' }])
  }
  function odstraniKomponento(id) {
    setKomponente(prev => prev.filter(k => k.id !== id))
  }

  const skupnaUtez = komponente.reduce((a, k) => a + Number(k.utez || 0), 0)
  const znanKomponente = komponente.filter(k => k.dosezeno !== '' && k.dosezeno !== '?')
  const neznanKomponente = komponente.filter(k => k.dosezeno === '' || k.dosezeno === '?')

  const trenutnoTehtano = znanKomponente.reduce((a, k) => a + Number(k.dosezeno || 0) * Number(k.utez || 0) / 100, 0)
  const preostalaUtez = neznanKomponente.reduce((a, k) => a + Number(k.utez || 0), 0)

  let potrebnoNaPreostalem = null
  if (neznanKomponente.length > 0 && preostalaUtez > 0) {
    potrebnoNaPreostalem = ((ciljnaOcena - trenutnoTehtano * 100 / skupnaUtez * skupnaUtez / 100) / preostalaUtez * 100).toFixed(1)
  }
  const skupajProcent = skupnaUtez > 0 ? (trenutnoTehtano / skupnaUtez * 100).toFixed(1) : '0'

  function shraniFormulo() {
    if (!imeShranjene.trim()) { prikaziObvestilo('Vnesi ime formule', 'napaka'); return }
    const nova = { id: genId(), ime: imeShranjene.trim(), komponente }
    const posodobljene = [...shranjeneFormule, nova]
    setShranjeneFormule(posodobljene)
    shraniFormule(posodobljene)
    setImeShranjene('')
    prikaziObvestilo('Formula shranjena', 'uspeh')
  }

  function naloziformulo(formula) {
    setKomponente(formula.komponente.map(k => ({ ...k, id: genId(), dosezeno: '' })))
  }

  if (!odprt) {
    return (
      <div className="kartica">
        <button
          className="dash-kartica-naslov"
          style={{ background: 'none', border: 'none', cursor: 'pointer', width: '100%', textAlign: 'left', padding: 0 }}
          onClick={() => setOdprt(true)}
        >
          Koliko še potrebujem?
          <i className="ti ti-chevron-right" style={{ marginLeft: 'auto', fontSize: '0.85rem', color: 'var(--besedilo3)' }} />
        </button>
      </div>
    )
  }

  return (
    <div className="kartica oc-kalkulator">
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 16 }}>
        <div className="dash-kartica-naslov" style={{ margin: 0 }}>
          Koliko še potrebujem?
        </div>
        <button className="gumb-ikona" onClick={() => setOdprt(false)}><i className="ti ti-chevron-up" /></button>
      </div>

      {shranjeneFormule.length > 0 && (
        <div style={{ marginBottom: 14 }}>
          <div style={{ fontSize: '0.7rem', fontWeight: 700, color: 'var(--besedilo3)', marginBottom: 6 }}>
            Shranjene formule
          </div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            {shranjeneFormule.map(f => (
              <button
                key={f.id}
                className="filter-gumb"
                onClick={() => naloziformulo(f)}
                style={{ fontSize: '0.78rem' }}
              >
                {f.ime}
              </button>
            ))}
          </div>
        </div>
      )}

      <div style={{ overflowX: 'auto' }}>
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '0.875rem' }}>
          <thead>
            <tr style={{ background: 'var(--ozadje2)' }}>
              <th style={{ padding: '8px 12px', textAlign: 'left', fontWeight: 700, fontSize: '0.7rem', color: 'var(--besedilo3)' }}>Komponenta</th>
              <th style={{ padding: '8px 12px', textAlign: 'center', fontWeight: 700, fontSize: '0.7rem', color: 'var(--besedilo3)', width: 80 }}>Utež %</th>
              <th style={{ padding: '8px 12px', textAlign: 'center', fontWeight: 700, fontSize: '0.7rem', color: 'var(--besedilo3)', width: 120 }}>Doseženo %</th>
              <th style={{ width: 36 }} />
            </tr>
          </thead>
          <tbody>
            {komponente.map(k => (
              <tr key={k.id} style={{ borderBottom: '1px solid var(--rob)' }}>
                <td style={{ padding: '8px 12px' }}>
                  <input
                    className="vhod"
                    value={k.ime}
                    onChange={e => posodobiKomponento(k.id, 'ime', e.target.value)}
                    style={{ width: '100%', fontSize: '0.875rem', padding: '5px 8px' }}
                  />
                </td>
                <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                  <input
                    className="vhod"
                    type="number" min={0} max={100}
                    value={k.utez}
                    onChange={e => posodobiKomponento(k.id, 'utez', e.target.value)}
                    style={{ width: 70, textAlign: 'center', fontFamily: 'var(--mono)', padding: '5px 6px' }}
                  />
                </td>
                <td style={{ padding: '8px 12px', textAlign: 'center' }}>
                  <input
                    className="vhod"
                    placeholder="? ali +"
                    value={k.dosezeno}
                    onChange={e => posodobiKomponento(k.id, 'dosezeno', e.target.value)}
                    style={{ width: 100, textAlign: 'center', fontFamily: 'var(--mono)', padding: '5px 6px', color: k.dosezeno && k.dosezeno !== '?' ? (Number(k.dosezeno) >= 50 ? 'var(--zelena)' : 'var(--rdeca)') : 'var(--besedilo3)' }}
                  />
                </td>
                <td style={{ padding: '8px 6px' }}>
                  <button className="gumb-ikona rdeca" style={{ width: 24, height: 24 }} onClick={() => odstraniKomponento(k.id)}>
                    <i className="ti ti-x" style={{ fontSize: '0.65rem' }} />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 10, alignItems: 'center', flexWrap: 'wrap' }}>
        <button className="gumb gumb-sekundarni" style={{ fontSize: '0.8rem', padding: '7px 12px' }} onClick={dodajKomponento}>
          <i className="ti ti-plus" /> Dodaj
        </button>
        <div style={{
          fontSize: '0.72rem', color: skupnaUtez === 100 ? 'var(--zelena)' : 'var(--rdeca)',
          padding: '4px 10px', borderRadius: 6,
          background: skupnaUtez === 100 ? 'var(--zelena-bg)' : 'var(--rdeca-bg)',
          fontWeight: 600,
        }}>
          Skupaj: {skupnaUtez}%{skupnaUtez !== 100 && ' ≠ 100%'}
        </div>
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12, marginTop: 16 }}>
        <div style={{ background: 'var(--ozadje2)', borderRadius: 10, padding: '14px 16px' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--besedilo3)', fontWeight: 700, marginBottom: 6 }}>Trenutno povprečje</div>
          <div style={{ fontSize: '2rem', fontWeight: 800, fontFamily: 'var(--mono)', color: Number(skupajProcent) >= 50 ? 'var(--zelena)' : 'var(--rdeca)' }}>
            {skupajProcent}%
          </div>
        </div>
        <div style={{ background: 'var(--ozadje2)', borderRadius: 10, padding: '14px 16px' }}>
          <div style={{ fontSize: '0.7rem', color: 'var(--besedilo3)', fontWeight: 700, marginBottom: 6 }}>
            Za cilj {ciljnaOcena}%
          </div>
          <input
            type="range" min={0} max={100} value={ciljnaOcena}
            onChange={e => setCiljnaOcena(Number(e.target.value))}
            style={{ width: '100%', accentColor: 'var(--modra)', marginBottom: 4 }}
          />
          {potrebnoNaPreostalem !== null ? (
            <div style={{ fontSize: '1.3rem', fontWeight: 800, fontFamily: 'var(--mono)', color: Number(potrebnoNaPreostalem) > 100 ? 'var(--rdeca)' : Number(potrebnoNaPreostalem) > 80 ? 'var(--rumena)' : 'var(--zelena)' }}>
              {Number(potrebnoNaPreostalem) > 100 ? 'Ni mogoče' : `${potrebnoNaPreostalem}% na preostalih`}
            </div>
          ) : (
            <div style={{ fontSize: '0.85rem', color: 'var(--besedilo3)', fontStyle: 'italic' }}>Vpiši dosežene točke</div>
          )}
        </div>
      </div>

      <div style={{ display: 'flex', gap: 8, marginTop: 14, alignItems: 'center' }}>
        <input
          className="vhod"
          placeholder="Ime formule za shranitev…"
          value={imeShranjene}
          onChange={e => setImeShranjene(e.target.value)}
          style={{ flex: 1 }}
        />
        <button className="gumb gumb-sekundarni" style={{ padding: '9px 14px' }} onClick={shraniFormulo}>
          <i className="ti ti-device-floppy" /> Shrani
        </button>
      </div>
    </div>
  )
}

function bereOcene() {
  try { return JSON.parse(localStorage.getItem(KLJUC) || '{}') } catch { return {} }
}
function hraniOcene(o) {
  try { localStorage.setItem(KLJUC, JSON.stringify(o)) } catch {}
}

function povprecje(arr) {
  if (!arr || arr.length === 0) return null
  return (arr.reduce((a, o) => a + o.vrednost, 0) / arr.length).toFixed(2)
}

function barvaNaOceno(v) {
  if (v >= 9) return 'var(--zelena)'
  if (v >= 7) return '#3B82F6'
  if (v >= 6) return 'var(--rumena)'
  return 'var(--rdeca)'
}

const LESTVICA = [
  { min: 9, max: 10, ime: 'Odlično',  barva: 'var(--zelena)' },
  { min: 8, max: 9,  ime: 'Prav dobro', barva: '#3B82F6' },
  { min: 7, max: 8,  ime: 'Dobro',    barva: '#60A5FA' },
  { min: 6, max: 7,  ime: 'Zadostno', barva: 'var(--rumena)' },
  { min: 1, max: 6,  ime: 'Nezadostno', barva: 'var(--rdeca)' },
]

function imeOcene(v) {
  return LESTVICA.find(l => v >= l.min && v < l.max + (l.max === 10 ? 1 : 0))?.ime || ''
}

export default function Ocene() {
  const { predmeti } = useApp()
  const [ocene, setOcene]       = useState(bereOcene)
  const [predmet, setPredmet]   = useState(predmeti[0]?.id || '')
  const imeRef = useRef(null)
  const [novaIme,  setNovaIme]  = useState('')
  const [novaVred, setNovaVred] = useState(8)

  function dodaj() {
    if (!novaIme.trim()) { prikaziObvestilo('Vnesi naziv ocene', 'napaka'); return }
    const nova = { ime: novaIme.trim(), vrednost: Number(novaVred), datum: new Date().toISOString() }
    const pos = { ...ocene, [predmet]: [...(ocene[predmet] || []), nova] }
    hraniOcene(pos)
    // najprej ocena v vrstici, povprečje se zavrti, ko pristane
    setLeti({ kljuc: `${predmet}-${pos[predmet].length - 1}`, vrednost: nova.vrednost, prej: ocene })
    setOcene(pos)
    setNovaIme(''); setNovaVred(8)
  }

  const [leti, setLeti] = useState(null)
  const vredRef = useRef(null)
  useLayoutEffect(() => {
    if (!leti) return
    let ziv = true
    poletiOcena(String(leti.vrednost).replace('.', ','), vredRef.current, document.querySelector(`[data-ocena="${leti.kljuc}"]`), barvaNaOceno(leti.vrednost)).then(() => ziv && setLeti(null))
    return () => { ziv = false }
  }, [leti])
  const stetje = leti ? leti.prej : ocene

  function izbrisi(pid, idx) {
    if (!confirm('Izbriši oceno?')) return
    const pos = { ...ocene, [pid]: ocene[pid].filter((_, i) => i !== idx) }
    setOcene(pos); hraniOcene(pos)
    prikaziObvestilo('Ocena izbrisana', 'uspeh')
  }

  // Skupno povprečje
  const vseOcene = Object.values(stetje).flat()
  const skupno   = povprecje(vseOcene)
  const skupnoN  = skupno ? parseFloat(skupno) : null

  // Predmeti z ocenami
  const predmetiZOcenami = predmeti.filter(p => (stetje[p.id] || []).length > 0)

  return (
    <Stran
      naslov="Ocene"
      povzetek={vseOcene.length ? `${oblika(vseOcene.length, 'ocena', 'oceni', 'ocene', 'ocen')} pri ${oblika(predmetiZOcenami.length, 'predmetu', 'predmetih', 'predmetih', 'predmetih')}.` : 'Dodaj prvo oceno in začne se računati povprečje.'}
      className="ocene"
      stolpci="dva"
      pas={vseOcene.length > 0 && <>
        <Stevilke vrednosti={[{ n: skupno.replace('.', ','), opis: `povprečje, ${imeOcene(skupnoN).toLowerCase()}` }]} />
        <figure><figcaption>Povprečje po predmetih</figcaption><Stolpci najvec={10} podatki={predmetiZOcenami.map(p => {
          const a = povprecje(stetje[p.id])
          return { kljuc: p.id, n: parseFloat(a), napis: parseFloat(a).toFixed(1).replace('.', ','), oznaka: p.ime, barva: `color-mix(in srgb, ${p.barva} 78%, #fff)`, opis: `${p.ime}: ${a}` }
        })} /></figure>
      </>}
    >
      <section>
        <h2>Predmeti</h2>
        {predmeti.map(p => {
          const seznam = ocene[p.id] || [], avg = povprecje(stetje[p.id] || [])
          return (
            <div key={p.id} className="ocene-vrsta">
              <span style={{ color: p.barva }}><Ikona e={p.ikona} /></span>
              <div>
                <b>{p.ime}</b>
                <div className="ocene-cipi">
                  {seznam.length === 0 && <small>Še ni ocen</small>}
                  {seznam.map((o, i) => (
                    <button key={i} data-ocena={`${p.id}-${i}`} title={`Izbriši: ${o.ime}${o.datum ? `, ${new Date(o.datum).toLocaleDateString('sl-SI')}` : ''}`} onClick={() => izbrisi(p.id, i)}>
                      <b style={{ color: barvaNaOceno(o.vrednost) }}>{String(o.vrednost).replace('.', ',')}</b> {o.ime}<i className="ti ti-x" />
                    </button>
                  ))}
                </div>
              </div>
              <button className="povezava" onClick={() => { setPredmet(p.id); imeRef.current?.focus() }}>Dodaj</button>
              <strong style={avg ? { color: barvaNaOceno(parseFloat(avg)) } : undefined}>{avg ? <Kolesca v={avg.replace('.', ',')} /> : '–'}</strong>
            </div>
          )
        })}
      </section>
      <section>
        <form className="obrazec" onSubmit={e => { e.preventDefault(); dodaj() }}>
          <h2>Nova ocena</h2>
          <label>Predmet<select className="vhod izbira" value={predmet} onChange={e => setPredmet(e.target.value)}>{predmeti.map(p => <option key={p.id} value={p.id}>{p.ime}</option>)}</select></label>
          <div className="obrazec-par ozka">
            <label>Za kaj<input ref={imeRef} className="vhod" placeholder="Kolokvij, seminarska" value={novaIme} onChange={e => setNovaIme(e.target.value)} /></label>
            <label>Ocena<input ref={vredRef} className="vhod" type="number" min={1} max={10} step={0.5} value={novaVred} onChange={e => setNovaVred(e.target.value)} /></label>
          </div>
          <button className="gumb gumb-primarni">Dodaj oceno</button>
        </form>
        <OcenaKalkulator predmeti={predmeti} />
      </section>
    </Stran>
  )
}
