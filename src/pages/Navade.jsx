// © 2026 Domen Arnuš. Vse pravice pridržane.
import Ikona from '../components/Ikona.jsx'
import { useState, useEffect } from 'react'
import { createPortal } from 'react-dom'
import { prikaziObvestilo } from '../toast.js'
import Stran, { Stevilke, Stolpci, zadnjiDnevi, DAN_KRATKO, oblika } from '../components/Stran.jsx'

const KLJUC_NAVADE = 'studyos-navade-seznam'
const KLJUC_VNOSI  = 'studyos-navade-vnosi'

const PRIVZETE_NAVADE = [
  { id: 'ucenje',   ime: 'Učenje',        ikona: '📚', barva: '#3B82F6' },
  { id: 'vadba',    ime: 'Telesna vadba',  ikona: '🏃', barva: '#22C55E' },
  { id: 'branje',   ime: 'Branje',         ikona: '📖', barva: '#8B5CF6' },
  { id: 'voda',     ime: 'Pitje vode',     ikona: '💧', barva: '#0891B2' },
  { id: 'spanec',   ime: 'Zgodaj spat',    ikona: '😴', barva: '#6366F1' },
]

const EMOIJI_IZBOR = ['📚','🏃','📖','💧','😴','🎯','💪','🧘','🍎','✍️','🎵','🌿','☀️','🧠','💻','🏋️','🚴','🤸']

function genId() { return Date.now().toString(36) + Math.random().toString(36).slice(2) }
function beriNavade() {
  try { const s = localStorage.getItem(KLJUC_NAVADE); if (s) return JSON.parse(s) } catch {}
  return PRIVZETE_NAVADE
}
function beriVnose()  { try { return JSON.parse(localStorage.getItem(KLJUC_VNOSI) || '{}') } catch { return {} } }
function shraniNavade(n) { try { localStorage.setItem(KLJUC_NAVADE, JSON.stringify(n)) } catch {} }
function shraniVnose(v)  { try { localStorage.setItem(KLJUC_VNOSI,  JSON.stringify(v)) } catch {} }

function danes() { return new Date().toISOString().slice(0, 10) }

function izracunajStreak(id, vnosi) {
  let streak = 0
  const d = new Date(); d.setHours(0,0,0,0)
  for (let i = 0; i < 365; i++) {
    const k = new Date(d); k.setDate(d.getDate() - i)
    const str = k.toISOString().slice(0, 10)
    if ((vnosi[str] || []).includes(id)) streak++
    else break
  }
  return streak
}

function zadnjih7(id, vnosi) {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i))
    const k = d.toISOString().slice(0, 10)
    return { k, opravljeno: (vnosi[k] || []).includes(id), jeDanes: k === danes() }
  })
}

export default function Navade() {
  const [navade,   setNavade]   = useState(beriNavade)
  const [vnosi,    setVnosi]    = useState(beriVnose)
  const [modal,    setModal]    = useState(false)
  const [uredi,    setUredi]    = useState(null)

  // forma
  const [fIme,   setFIme]   = useState('')
  const [fIkona, setFIkona] = useState('📚')
  const [fBarva, setFBarva] = useState('#3B82F6')

  const danasDatum = danes()

  function preklopi(id) {
    const vnos = { ...vnosi }
    const arr  = [...(vnos[danasDatum] || [])]
    const idx  = arr.indexOf(id)
    if (idx === -1) arr.push(id)
    else arr.splice(idx, 1)
    vnos[danasDatum] = arr
    setVnosi(vnos)
    shraniVnose(vnos)
  }

  function odpriModal(navada = null) {
    if (navada) {
      setUredi(navada.id); setFIme(navada.ime); setFIkona(navada.ikona); setFBarva(navada.barva)
    } else {
      setUredi(null); setFIme(''); setFIkona('📚'); setFBarva('#3B82F6')
    }
    setModal(true)
  }

  function shrani() {
    if (!fIme.trim()) return
    let nove
    if (uredi) {
      nove = navade.map(n => n.id === uredi ? { ...n, ime: fIme.trim(), ikona: fIkona, barva: fBarva } : n)
      prikaziObvestilo('Navada posodobljena', 'uspeh')
    } else {
      nove = [...navade, { id: genId(), ime: fIme.trim(), ikona: fIkona, barva: fBarva }]
      prikaziObvestilo('Navada dodana', 'uspeh')
    }
    setNavade(nove); shraniNavade(nove); setModal(false)
  }

  function izbrisi(id) {
    if (!confirm('Izbriši navado?')) return
    const nove = navade.filter(n => n.id !== id)
    setNavade(nove); shraniNavade(nove)
    prikaziObvestilo('Navada izbrisana', 'info')
  }

  const danesDokoncane = navade.filter(n => (vnosi[danasDatum] || []).includes(n.id)).length
  const procent = navade.length > 0 ? Math.round((danesDokoncane / navade.length) * 100) : 0

  return (
    <Stran
      naslov="Navade"
      povzetek={procent === 100 ? 'Vse za danes je opravljeno.' : `Danes ${danesDokoncane} od ${navade.length}.`}
      className="navade"
      orodja={<button className="gumb gumb-primarni" onClick={() => odpriModal()}><i className="ti ti-plus" /> Dodaj navado</button>}
      pas={<>
        <Stevilke vrednosti={[{ n: `${procent} %`, opis: 'danes' }, { n: Math.max(0, ...navade.map(n => izracunajStreak(n.id, vnosi))), opis: 'najdaljši niz dni' }]} />
        {zadnjiDnevi(14).some(d => vnosi[d.kljuc]?.length) && <figure><figcaption>Opravljene navade, zadnjih 14 dni</figcaption><Stolpci najvec={Math.max(1, navade.length)} podatki={zadnjiDnevi(14).map(({ kljuc, datum }, i) => ({ kljuc, zdaj: i === 13, oznaka: DAN_KRATKO[datum.getDay()], opis: datum.toLocaleDateString('sl-SI'), n: navade.filter(n => (vnosi[kljuc] || []).includes(n.id)).length }))} /></figure>}
      </>}
    >
      <section>
        {navade.length === 0 ? (
          <div className="prazno"><b>Še ni navad.</b><p>Dodaj eno majhno stvar, ki jo želiš delati vsak dan.</p><button className="gumb gumb-sekundarni" onClick={() => odpriModal()}>Dodaj navado</button></div>
        ) : (
          <div className="navade-tabela">
            <div className="navade-glava"><span>Navada</span>{zadnjiDnevi(7).map(({ kljuc, datum }, i) => <span key={kljuc}>{i === 6 ? 'danes' : DAN_KRATKO[datum.getDay()]}</span>)}<span>Niz</span><span /></div>
            {navade.map(navada => {
              const niz = izracunajStreak(navada.id, vnosi)
              return (
                <div key={navada.id} style={{ '--b': navada.barva }}>
                  <span className="navade-ime"><Ikona e={navada.ikona} />{navada.ime}</span>
                  {zadnjih7(navada.id, vnosi).map(({ k, opravljeno, jeDanes }) => jeDanes
                    ? <button key={k} className="danes" aria-label={`${navada.ime}, danes`} aria-pressed={opravljeno} onClick={() => preklopi(navada.id)}><i className="ti ti-check" /></button>
                    : <span key={k} className={`dan ${opravljeno ? 'da' : ''}`}>{opravljeno && <i className="ti ti-check" />}</span>)}
                  <span className="navade-niz">{oblika(niz, 'dan', 'dneva', 'dni', 'dni')}</span>
                  <span className="navade-orodja">
                    <button className="gumb-ikona" onClick={() => odpriModal(navada)} title="Uredi"><i className="ti ti-edit" /></button>
                    <button className="gumb-ikona rdeca" onClick={() => izbrisi(navada.id)} title="Izbriši"><i className="ti ti-trash" /></button>
                  </span>
                </div>
              )
            })}
          </div>
        )}
      </section>

      {/* Modal */}
      {modal && createPortal(
        <div onClick={e => e.target === e.currentTarget && setModal(false)} style={{
          position:'fixed', inset:0, background:'rgba(2,8,23,0.75)', backdropFilter:'blur(4px)',
          zIndex:9999, display:'flex', alignItems:'center', justifyContent:'center', padding:'20px',
        }}>
          <div style={{
            background:'var(--ozadje1)', border:'1.5px solid var(--rob)', borderRadius:16,
            padding:'28px', width:'100%', maxWidth:420,
            maxHeight:'calc(100vh - 40px)', overflowY:'auto',
            boxShadow:'0 8px 48px rgba(0,0,20,0.7)',
          }}>
            <h2 style={{ fontSize:'1.1rem', fontWeight:700, marginBottom:20 }}>
              {uredi ? 'Uredi navado' : 'Dodaj navado'}
            </h2>

            <div style={{ display:'flex', flexDirection:'column', gap:14 }}>
              <div>
                <label style={{ fontSize:'0.8rem', color:'var(--besedilo3)', display:'block', marginBottom:5 }}>Ime *</label>
                <input className="vhod" placeholder="Npr. Meditacija…" value={fIme}
                  onChange={e => setFIme(e.target.value)}
                  onKeyDown={e => e.key === 'Enter' && shrani()}
                  autoFocus />
              </div>

              <div>
                <label style={{ fontSize:'0.8rem', color:'var(--besedilo3)', display:'block', marginBottom:8 }}>Ikona</label>
                <div style={{ display:'flex', flexWrap:'wrap', gap:6 }}>
                  {EMOIJI_IZBOR.map(e => (
                    <button key={e} onClick={() => setFIkona(e)} style={{
                      width:36, height:36, borderRadius:8, fontSize:'1.1rem',
                      border:`2px solid ${fIkona === e ? 'var(--modra)' : 'var(--rob)'}`,
                      background: fIkona === e ? 'var(--ozadje3)' : 'transparent',
                      cursor:'pointer',
                    }}><Ikona e={e} /></button>
                  ))}
                </div>
              </div>

              <div>
                <label style={{ fontSize:'0.8rem', color:'var(--besedilo3)', display:'block', marginBottom:5 }}>Barva</label>
                <input type="color" value={fBarva} onChange={e => setFBarva(e.target.value)}
                  style={{ width:48, height:36, padding:2, borderRadius:8, border:'1.5px solid var(--rob)', cursor:'pointer', background:'none' }} />
              </div>
            </div>

            <div style={{ display:'flex', justifyContent:'flex-end', gap:8, marginTop:22 }}>
              <button className="gumb gumb-sekundarni" onClick={() => setModal(false)}>Prekliči</button>
              <button className="gumb gumb-primarni" onClick={shrani} disabled={!fIme.trim()}>
                {uredi ? 'Shrani' : <><i className="ti ti-plus" /> Dodaj</>}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}
    </Stran>
  )
}
