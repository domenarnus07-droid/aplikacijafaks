// © 2026 Domen Arnuš. Vse pravice pridržane.
import Ikona from '../components/Ikona.jsx'
import { useState, useRef, useLayoutEffect } from 'react'
import { prikaziObvestilo } from '../toast.js'
import KolikoSe from '../components/KolikoSe.jsx'
import { useApp } from '../App.jsx'
import { Kolesca, poletiOcena } from '../animacije.jsx'
import Stran, { Stevilke, Stolpci, Preklop, oblika } from '../components/Stran.jsx'

const KLJUC = 'studyos-ocene'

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

  const [stran, setStran] = useState('izracun')

  function dodaj(ime = novaIme.trim(), vrednost = Number(novaVred)) {
    if (!ime) { prikaziObvestilo('Vnesi naziv ocene', 'napaka'); return }
    const nova = { ime, vrednost, datum: new Date().toISOString() }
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
              <button className="povezava" onClick={() => { setPredmet(p.id); setStran('nova'); setTimeout(() => imeRef.current?.focus()) }}>Dodaj</button>
              <strong style={avg ? { color: barvaNaOceno(parseFloat(avg)) } : undefined}>{avg ? <Kolesca v={avg.replace('.', ',')} /> : '–'}</strong>
            </div>
          )
        })}
      </section>
      <section className="ocene-desno">
        <Preklop oznaka="Izračun ali vnos" izbrano={stran} izberi={setStran} moznosti={[{ k: 'izracun', l: 'Koliko še potrebujem?' }, { k: 'nova', l: 'Nova ocena' }]} />
        {stran === 'izracun' ? <KolikoSe predmeti={predmeti} predmet={predmet} setPredmet={setPredmet} zapisi={o => dodaj('Končna ocena', o)} /> : <form className="obrazec" onSubmit={e => { e.preventDefault(); dodaj() }}>
          <label>Predmet<select className="vhod izbira" value={predmet} onChange={e => setPredmet(e.target.value)}>{predmeti.map(p => <option key={p.id} value={p.id}>{p.ime}</option>)}</select></label>
          <div className="obrazec-par ozka">
            <label>Za kaj<input ref={imeRef} className="vhod" placeholder="Kolokvij, seminarska" value={novaIme} onChange={e => setNovaIme(e.target.value)} /></label>
            <label>Ocena<input ref={vredRef} className="vhod" type="number" min={1} max={10} step={0.5} value={novaVred} onChange={e => setNovaVred(e.target.value)} /></label>
          </div>
          <button className="gumb gumb-primarni">Dodaj oceno</button>
        </form>}
      </section>
    </Stran>
  )
}
