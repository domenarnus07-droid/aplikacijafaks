// © 2026 Domen Arnuš. Vse pravice pridržane.
// Meni v glavi, na telefonu spodnja vrstica. Pod glavo teče črta dneva z današnjimi urami.
import { useState, useEffect, useLayoutEffect, useRef } from 'react'
import { useApp } from '../App.jsx'
import { barvaUre, BARVE_AKCENTA } from '../barve.js'
import PwaNamestitev from './PwaNamestitev.jsx'

const GLAVNE = ['danes', 'zapiski', 'naloge', 'urnik', 'izpiti', 'ocene']
const TELEFON = ['danes', 'zapiski', 'naloge', 'urnik']
const SKUPINE = [
  ['Učenje', ['kviz', 'vzorec', 'bralnik']],
  ['Načrt', ['koledar', 'semester', 'projekti']],
  ['Napredek', ['pregled', 'statistike', 'navade', 'dosezki', 'teden']],
]
const TEDEN = { oznaka: 'Tedenski pregled', ikona: 'ti-calendar-stats' }

function CrtaDneva({ predmeti, stran }) {
  const [zdaj, setZdaj] = useState(Date.now)
  useEffect(() => { const t = setInterval(() => setZdaj(Date.now()), 30000); return () => clearInterval(t) }, [])
  const d = new Date(zdaj), ura = d.getHours() + d.getMinutes() / 60, dan = (d.getDay() + 6) % 7
  let ure = []
  try { ure = JSON.parse(localStorage.getItem('studyos-local-urnik') || '[]').filter(u => u.dan === dan) } catch {}
  const OD = 8, DO = 20, x = h => Math.max(0, Math.min(100, (h - OD) / (DO - OD) * 100))
  return (
    <div className="crta-dneva" aria-hidden="true" key={stran}>
      <i className="preteklo" style={{ width: `${x(ura)}%` }} />
      {ure.map(u => <i key={u._id} style={{ left: `${x(u.ura)}%`, width: `${x(u.ura + u.trajanje) - x(u.ura)}%`, background: barvaUre(u, predmeti), opacity: ura > u.ura + u.trajanje ? .35 : 1 }} />)}
      <b style={{ left: `${x(ura)}%` }} />
    </div>
  )
}

export default function Meni({
  strani, stran, setStran, temno, setTemno, nalogeBadge,
  aktivniPredmet, setAktivniPredmet, predmeti, onKlikPredmet, onIskanje,
  vseTagi, setVseTagi, aktivniTag, setAktivniTag, onTedenski, jeOnline, uporabnik, onOdjava,
}) {
  const [odprto, setOdprto] = useState(null)   // 'vec' ali 'racun'
  const [drsnik, setDrsnik] = useState(null)
  const nav = useRef(null), glava = useRef(null)
  const vVec = !GLAVNE.includes(stran) && stran !== 'nastavitve'
  const predmet = predmeti.find(p => p.id === aktivniPredmet)

  useEffect(() => {
    if (!odprto) return
    const h = e => { if (e.key ? e.key === 'Escape' : !e.target.closest?.('.glava, .spodnji')) setOdprto(null) }
    window.addEventListener('pointerdown', h); window.addEventListener('keydown', h)
    return () => { window.removeEventListener('pointerdown', h); window.removeEventListener('keydown', h) }
  }, [odprto])

  // Podlaga pod izbrano povezavo zdrsne na novo mesto
  useLayoutEffect(() => {
    const meri = () => {
      const el = nav.current?.querySelector('[data-aktivna]')
      setDrsnik(el?.offsetWidth ? { left: el.offsetLeft, width: el.offsetWidth } : null)
    }
    meri()
    const o = new ResizeObserver(meri)
    o.observe(nav.current)
    return () => o.disconnect()
  }, [stran, nalogeBadge])

  const pojdi = k => { setOdprto(null); k === 'teden' ? onTedenski() : setStran(k) }
  const preklopi = k => setOdprto(o => o === k ? null : k)
  function izbrisiTag(tag) {
    const novi = vseTagi.filter(t => t !== tag)
    setVseTagi(novi)
    try { localStorage.setItem('studyos-tagi-cache', JSON.stringify(novi)) } catch {}
    if (aktivniTag === tag) setAktivniTag(null)
  }
  const stanje = jeOnline === null ? 'Povezujem' : jeOnline ? 'Povezano, vse se shranjuje v račun' : 'Brez povezave, shranjujem v napravo'
  const ime = uporabnik?.username || 'Gost', gost = !uporabnik || uporabnik.vloga === 'gost' || ime === 'Gost'
  const prikaz = localStorage.getItem('studyos-ime') || ime.split('@')[0]
  const { barvaAkcent, setBarvaAkcent } = useApp()
  const znacka = k => k === 'naloge' && nalogeBadge > 0 && <span className="znacka">{nalogeBadge}</span>

  return (
    <>
      <header className="glava" ref={glava}>
        <div className="glava-vrsta">
          <button className="glava-znak" onClick={() => pojdi('danes')} aria-label="StudyOS, na stran Danes">
            <span><i className="ti ti-school" /></span>StudyOS
          </button>

          <nav className="glava-nav" ref={nav} aria-label="Glavni meni">
            {drsnik && <span className="glava-drsnik" style={{ transform: `translateX(${drsnik.left}px)`, width: drsnik.width }} />}
            {GLAVNE.map(k => (
              <button key={k} data-aktivna={stran === k || undefined} aria-current={stran === k ? 'page' : undefined} onClick={() => pojdi(k)}>
                {strani[k].oznaka}{znacka(k)}
              </button>
            ))}
            <button data-aktivna={vVec || undefined} aria-expanded={odprto === 'vec'} onClick={() => preklopi('vec')}>
              {vVec ? strani[stran]?.oznaka : 'Več'}<i className="ti ti-chevron-down" />
            </button>
          </nav>

          <div className="glava-desno">
            {(predmet || aktivniTag) && (
              <button className="glava-filter" title="Počisti filter" onClick={() => { setAktivniPredmet(null); setAktivniTag(null) }}>
                {predmet && <i className="pika" style={{ background: predmet.barva }} />}{predmet?.ime || `#${aktivniTag}`}<i className="ti ti-x" />
              </button>
            )}
            <button className="glava-iskanje" title="Iskanje (Ctrl + K)" aria-label="Iskanje" onClick={() => { setOdprto(null); onIskanje() }}>
              <i className="ti ti-search" /><span>Poišči zapisek, nalogo</span>
            </button>
            <button className="glava-gumb" title={temno ? 'Svetli način' : 'Temni način'} aria-label={temno ? 'Svetli način' : 'Temni način'} onClick={() => setTemno(t => !t)}>
              <span className="tema-ikona" data-temno={temno || undefined}><i className="ti ti-moon" /><i className="ti ti-sun" /></span>
            </button>
            <button className="glava-racun" aria-label="Račun" aria-expanded={odprto === 'racun'} title={stanje} onClick={() => preklopi('racun')}>
              {ime[0].toUpperCase()}<i className={jeOnline === false ? 'brez' : jeOnline ? 'ok' : ''} />
            </button>
          </div>
        </div>
        {stran !== 'danes' && <CrtaDneva predmeti={predmeti} stran={stran} />}

        <div className={`glava-plosca ${odprto === 'vec' ? 'odprta' : ''}`} inert={odprto === 'vec' ? undefined : ''}>
          <div className="glava-stolpci">
            <section className="samo-telefon">
              <h2>Šola</h2>
              {['izpiti', 'ocene'].map(k => <button key={k} className={stran === k ? 'aktiven' : ''} onClick={() => pojdi(k)}><i className={`ti ${strani[k].ikona}`} />{strani[k].oznaka}</button>)}
            </section>
            {SKUPINE.map(([naslov, kljuci]) => (
              <section key={naslov}>
                <h2>{naslov}</h2>
                {kljuci.map(k => { const s = strani[k] || TEDEN; return (
                  <button key={k} className={stran === k ? 'aktiven' : ''} onClick={() => pojdi(k)}><i className={`ti ${s.ikona}`} />{s.oznaka}</button>
                ) })}
              </section>
            ))}
            <section>
              <h2>Zapiski po predmetih</h2>
              {predmeti.map(p => (
                <button key={p.id} className={aktivniPredmet === p.id ? 'aktiven' : ''} onClick={() => { onKlikPredmet(p.id); setOdprto(null) }}>
                  <i className="pika" style={{ background: p.barva }} />{p.ime}
                </button>
              ))}
            </section>
            {vseTagi.length > 0 && (
              <section>
                <h2>Oznake</h2>
                <div className="glava-tagi">
                  {vseTagi.slice(0, 12).map(tag => (
                    <span key={tag} className={aktivniTag === tag ? 'aktiven' : ''}>
                      <button onClick={() => { setAktivniTag(aktivniTag === tag ? null : tag); pojdi('zapiski') }}>{tag}</button>
                      <button aria-label={`Zbriši oznako ${tag}`} onClick={() => izbrisiTag(tag)}><i className="ti ti-x" /></button>
                    </span>
                  ))}
                </div>
              </section>
            )}
          </div>
        </div>

        <div className={`glava-racun-meni ${odprto === 'racun' ? 'odprta' : ''}`} inert={odprto === 'racun' ? undefined : ''}>
          <div className="racun-kdo">
            <span>{ime[0].toUpperCase()}</span>
            <div><b title={ime}>{prikaz}</b><small>{gost ? 'Podatki so samo na tej napravi' : stanje}</small></div>
          </div>
          <button className="racun-tema" role="switch" aria-checked={temno} onClick={() => setTemno(t => !t)}>
            <span>{temno ? 'Temna tema' : 'Svetla tema'}</span>
            <span className="dan-noc" data-noc={temno || undefined}><i /><i /><i /><b /></span>
          </button>
          <div className="racun-barve">
            <span>Barva</span>
            <div>{BARVE_AKCENTA.map(([b, oznaka]) => <button key={b} style={{ '--b': b }} aria-label={oznaka} title={oznaka} aria-pressed={barvaAkcent === b} onClick={() => setBarvaAkcent(b)} />)}</div>
          </div>
          <PwaNamestitev />
          <button className="racun-vrstica" onClick={() => pojdi('nastavitve')}><i className="ti ti-settings" />Nastavitve</button>
          {gost
            ? <button className="racun-glavni" onClick={onOdjava}>Prijava ali nov račun<i className="ti ti-arrow-right" /></button>
            : <button className="racun-vrstica odjava" onClick={onOdjava}><i className="ti ti-logout" />Odjava</button>}
        </div>
      </header>

      <nav className="spodnji" aria-label="Meni na telefonu">
        {TELEFON.map(k => (
          <button key={k} className={stran === k ? 'aktiven' : ''} aria-current={stran === k ? 'page' : undefined} onClick={() => pojdi(k)}>
            <i className={`ti ${strani[k].ikona}`} />{strani[k].oznaka}{znacka(k)}
          </button>
        ))}
        <button className={odprto === 'vec' || !TELEFON.includes(stran) ? 'aktiven' : ''} aria-expanded={odprto === 'vec'} onClick={() => preklopi('vec')}><i className="ti ti-menu-2" />Več</button>
      </nav>
    </>
  )
}
