// © 2026 Domen Arnuš. Vse pravice pridržane.
import { ureTedna, uraMin } from '../teden.js'
import Ikona from '../components/Ikona.jsx'
import { useState, useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import {
  pridobiZapiske, pridobiNaloge, pridobiUrnik, preklopiOpravljenost, aiRazgovor
} from '../api.js'
import { prikaziObvestilo } from '../toast.js'
import { useApp } from '../App.jsx'
import { barvaUre } from '../barve.js'
import { narisiKljukico, useZdrs } from '../animacije.jsx'
import Stran, { Stevilke, Stolpci, zadnjiDnevi, DAN_KRATKO, oblika } from '../components/Stran.jsx'

const DNEVI = ['ponedeljek', 'torek', 'sreda', 'četrtek', 'petek', 'sobota', 'nedelja']

function pozdrav() {
  const ura = new Date().getHours()
  const ime = localStorage.getItem('studyos-ime') || 'Študent'
  if (ura < 12) return `Dobro jutro, ${ime}!`
  if (ura < 18) return `Dober dan, ${ime}!`
  return `Dober večer, ${ime}!`
}

function slovenskiDatum() {
  const d = new Date()
  const meseci = ['januar','februar','marec','april','maj','junij',
                  'julij','avgust','september','oktober','november','december']
  return `${DNEVI[d.getDay() === 0 ? 6 : d.getDay() - 1]}, ${d.getDate()}. ${meseci[d.getMonth()]} ${d.getFullYear()}`
}

// ── Widget config ─────────────────────────────────────────────────────────────
const WIDGETI_PRIVZETI = {
  rok: true, nadaljuj: true, cilji: true, pomo_graf: true,
  urnik: true, naloge: true, statistike: true, aktivnost: true,
  fokus_seznam: true, navade: true,
}
const WIDGET_IMENA = {
  rok: 'Naslednji rok', nadaljuj: 'Nadaljuj zapisek', cilji: 'Cilji tega tedna',
  pomo_graf: 'Minute fokusa', urnik: 'Današnji urnik', naloge: 'Aktivne naloge',
  statistike: 'Predmeti', aktivnost: 'Aktivnost',
  fokus_seznam: 'Danes naredim',
  navade: 'Dnevne navade',
}

function beriWidgete() {
  try {
    const s = localStorage.getItem('studyos-dash-config')
    if (s) return { ...WIDGETI_PRIVZETI, ...JSON.parse(s) }
  } catch {}
  return { ...WIDGETI_PRIVZETI }
}
function hraniWidgete(w) {
  try { localStorage.setItem('studyos-dash-config', JSON.stringify(w)) } catch {}
}

// ── Streak ────────────────────────────────────────────────────────────────────
function izracunajStreak() {
  try {
    const arr = JSON.parse(localStorage.getItem('studyos-aktivni-dnevi') || '[]')
    const dnevi = new Set(arr)
    let streak = 0
    const danes = new Date()
    for (let i = 0; i < 366; i++) {
      const d = new Date(danes)
      d.setDate(danes.getDate() - i)
      const str = d.toISOString().slice(0, 10)
      if (dnevi.has(str)) streak++
      else break
    }
    return streak
  } catch { return 0 }
}

function belezidanes() {
  try {
    const danes = new Date().toISOString().slice(0, 10)
    const arr = JSON.parse(localStorage.getItem('studyos-aktivni-dnevi') || '[]')
    if (!arr.includes(danes)) {
      const zdaj = new Date()
      const filtriran = arr.filter(d => (zdaj - new Date(d)) / 86400000 <= 365)
      filtriran.push(danes)
      localStorage.setItem('studyos-aktivni-dnevi', JSON.stringify(filtriran))
    }
  } catch {}
}

// ── Aktivnost heatmap ─────────────────────────────────────────────────────────
function AktivnostMreza({ zapiski, naloge }) {
  const TEDNOV = 10
  const danes  = new Date(); danes.setHours(12, 0, 0, 0)

  const aktivnost = {}
  const dodaj = (dateStr) => {
    if (!dateStr) return
    const d = new Date(dateStr); d.setHours(12, 0, 0, 0)
    const k = d.toISOString().slice(0, 10)
    aktivnost[k] = (aktivnost[k] || 0) + 1
  }
  zapiski.forEach(z => dodaj(z.ustvarjen))
  naloge.forEach(n  => dodaj(n.ustvarjena))

  try {
    const obiski = JSON.parse(localStorage.getItem('studyos-aktivni-dnevi') || '[]')
    obiski.forEach(d => { aktivnost[d] = (aktivnost[d] || 0) })
  } catch {}

  const max = Math.max(1, ...Object.values(aktivnost))
  const danTedna = (danes.getDay() + 6) % 7
  const zacetek  = new Date(danes)
  zacetek.setDate(danes.getDate() - danTedna - (TEDNOV - 1) * 7)

  const tedni = []
  for (let t = 0; t < TEDNOV; t++) {
    const dnevi = []
    for (let d = 0; d < 7; d++) {
      const datum = new Date(zacetek)
      datum.setDate(zacetek.getDate() + t * 7 + d)
      const kljuc     = datum.toISOString().slice(0, 10)
      const prihodnji = datum > danes
      dnevi.push({ kljuc, stevilo: prihodnji ? null : (aktivnost[kljuc] || 0), je_danes: datum.getTime() === danes.getTime() })
    }
    tedni.push(dnevi)
  }

  function barva(n) {
    if (n === null) return 'transparent'
    if (n === 0)    return 'var(--ozadje3)'
    return `rgba(37,99,235,${0.25 + Math.min(1, n / max) * 0.75})`
  }

  const KRATKO = ['P','T','S','Č','P','S','N']
  return (
    <div>
      <div style={{ display: 'flex', gap: 4 }}>
        <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginRight: 2 }}>
          {KRATKO.map((d, i) => (
            <div key={i} style={{ height: 14, fontSize: '0.6rem', color: 'var(--besedilo3)', width: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              {i % 2 === 0 ? d : ''}
            </div>
          ))}
        </div>
        {tedni.map((teden, ti) => (
          <div key={ti} style={{ flex: 1, display: 'flex', flexDirection: 'column', gap: 4 }}>
            {teden.map((cel, di) => (
              <div
                key={di}
                title={cel.stevilo !== null ? `${cel.kljuc}: ${cel.stevilo}` : ''}
                style={{
                  height: 14, borderRadius: 3,
                  background: barva(cel.stevilo),
                  boxSizing: 'border-box',
                  border: cel.je_danes ? `1.5px solid var(--modra)` : 'none',
                }}
              />
            ))}
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: '0.68rem', color: 'var(--besedilo3)' }}>
        <span>{TEDNOV} tednov nazaj</span>
        <span>Danes</span>
      </div>
    </div>
  )
}

// ── Odštevalnik roka ──────────────────────────────────────────────────────────
function OdstevalnikRoka({ naloga }) {
  const d     = new Date(naloga.rok)
  const danes = new Date(); danes.setHours(0, 0, 0, 0)
  const diff  = Math.round((d - danes) / 86400000)
  const barva = diff <= 0 ? 'var(--rdeca)' : diff <= 2 ? 'var(--rumena)' : 'var(--modra)'

  return (
    <div className="rok-velik">
      <strong style={{ color: barva }}>{diff === 0 ? 'Danes' : diff === 1 ? 'Jutri' : oblika(Math.abs(diff), 'dan', 'dneva', 'dni', 'dni')}</strong>
      <span>{diff < 0 && 'zamuja '}<b>{naloga.besedilo}</b></span>
    </div>
  )
}

const PRIORITETA_VRSTNI_RED = { visoka: 0, srednja: 1, nizka: 2 }

// ── Cilji tega tedna ──────────────────────────────────────────────────────────
function getTeden() {
  const d = new Date(), jan1 = new Date(d.getFullYear(), 0, 1)
  const teden = Math.ceil(((d - jan1) / 86400000 + jan1.getDay() + 1) / 7)
  return `${d.getFullYear()}-W${String(teden).padStart(2, '00')}`
}
function beriCilje() {
  try {
    const s = localStorage.getItem('studyos-cilji')
    if (s) {
      const obj = JSON.parse(s)
      if (obj.teden === getTeden()) return obj.cilji
    }
  } catch {}
  return [{ id: 1, besedilo: '', opravljeno: false }, { id: 2, besedilo: '', opravljeno: false }, { id: 3, besedilo: '', opravljeno: false }]
}
function shraniCilje(cilji) {
  try { localStorage.setItem('studyos-cilji', JSON.stringify({ teden: getTeden(), cilji })) } catch {}
}

function tedenFokusMin() {
  try {
    const sesije = JSON.parse(localStorage.getItem('studyos-pomo-sesije') || '[]')
    const danes = new Date(); danes.setHours(0, 0, 0, 0)
    const ponedeljek = new Date(danes)
    ponedeljek.setDate(danes.getDate() - ((danes.getDay() + 6) % 7))
    return sesije
      .filter(s => s.tip === 'fokus' && new Date(s.zacetek) >= ponedeljek)
      .reduce((a, s) => a + (s.trajanje || 0), 0)
  } catch { return 0 }
}

function CiljiWidget() {
  const [cilji, setCilji] = useState(beriCilje)
  const [ciljUre, setCiljUre] = useState(() => {
    const v = localStorage.getItem('studyos-dash-cilj-ure')
    return v ? Number(v) : 10
  })
  const [urejiUre, setUrejiUre] = useState(false)
  const fokusMin = tedenFokusMin()
  const fokusUre = Math.round(fokusMin / 60 * 10) / 10
  const pct = Math.min(100, Math.round(fokusUre / ciljUre * 100))

  function preklopi(id) {
    const novi = cilji.map(c => c.id === id ? { ...c, opravljeno: !c.opravljeno } : c)
    setCilji(novi); shraniCilje(novi)
  }
  function spremeniBesedilo(id, v) {
    const novi = cilji.map(c => c.id === id ? { ...c, besedilo: v } : c)
    setCilji(novi); shraniCilje(novi)
  }
  const opravljenih = cilji.filter(c => c.besedilo.trim() && c.opravljeno).length
  const skupaj = cilji.filter(c => c.besedilo.trim()).length
  return (
    <div className="kartica" style={{ marginBottom: 0 }}>
      <div className="dash-kartica-naslov" style={{ justifyContent: 'space-between' }}>
        <span>Cilji tega tedna</span>
        {skupaj > 0 && <span style={{ fontSize: '0.75rem', fontFamily: 'var(--mono)', color: 'var(--besedilo3)' }}>{opravljenih}/{skupaj}</span>}
      </div>

      {/* Fokus ure cilj */}
      <div style={{ marginBottom: 12 }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5 }}>
          <i className="ti ti-clock" style={{ color: '#F59E0B', fontSize: '0.8rem' }} />
          <span style={{ fontSize: '0.78rem', fontWeight: 600, flex: 1 }}>
            Fokus: {fokusUre}h / {' '}
            {urejiUre
              ? <input
                  type="number" min="1" max="80"
                  value={ciljUre}
                  onChange={e => { const v = Number(e.target.value); setCiljUre(v); localStorage.setItem('studyos-dash-cilj-ure', v) }}
                  onBlur={() => setUrejiUre(false)}
                  autoFocus
                  style={{ width: 44, fontSize: '0.78rem', fontWeight: 600, padding: '0 4px', border: '1px solid var(--modra)', borderRadius: 5, background: 'var(--ozadje1)', color: 'var(--besedilo1)', fontFamily: 'inherit' }}
                />
              : <span style={{ cursor: 'pointer', color: 'var(--besedilo3)', textDecoration: 'underline dotted' }} onClick={() => setUrejiUre(true)}>{ciljUre}h cilja</span>
            }
          </span>
          <span style={{ fontSize: '0.75rem', fontFamily: 'var(--mono)', color: pct >= 100 ? 'var(--zelena)' : 'var(--besedilo3)', fontWeight: pct >= 100 ? 700 : 400 }}>
            {pct}%
          </span>
        </div>
        <div style={{ height: 7, background: 'var(--ozadje3)', borderRadius: 4, overflow: 'hidden' }}>
          <div style={{ height: '100%', width: `${pct}%`, background: pct >= 100 ? 'var(--zelena)' : '#F59E0B', borderRadius: 4, transition: 'width 0.5s ease' }} />
        </div>
      </div>

      {cilji.map(c => (
        <div key={c.id} className="dash-cilji-vnos">
          <button
            className={`naloga-krogec ${c.opravljeno && c.besedilo.trim() ? 'oznacen' : ''}`}
            style={{ width: 20, height: 20, flexShrink: 0 }}
            onClick={() => c.besedilo.trim() && preklopi(c.id)}
          >
            {c.opravljeno && c.besedilo.trim() && <i className="ti ti-check" style={{ fontSize: '0.62rem', color: '#fff' }} />}
          </button>
          <input
            className="vhod"
            style={{ border: 'none', background: 'transparent', padding: '2px 4px', fontSize: '0.875rem',
              textDecoration: c.opravljeno && c.besedilo.trim() ? 'line-through' : 'none',
              opacity: c.opravljeno && c.besedilo.trim() ? 0.55 : 1 }}
            placeholder={`Cilj ${c.id}…`}
            value={c.besedilo}
            onChange={e => spremeniBesedilo(c.id, e.target.value)}
          />
        </div>
      ))}
    </div>
  )
}

// ── Fokus seznam za danes ─────────────────────────────────────────────────────
function FokusSeznam() {
  const danes = new Date().toISOString().slice(0, 10)
  const KLJUC = `studyos-danes-${danes}`

  const [items, setItems] = useState(() => {
    try { return JSON.parse(localStorage.getItem(KLJUC) || '[]') } catch { return [] }
  })
  const [vhod, setVhod] = useState('')

  function shrani(novi) {
    setItems(novi)
    try { localStorage.setItem(KLJUC, JSON.stringify(novi)) } catch {}
  }

  function dodaj(e) {
    e.preventDefault()
    if (!vhod.trim()) return
    shrani([...items, { id: Date.now(), besedilo: vhod.trim(), opravljeno: false }])
    setVhod('')
  }

  function preklopi(id) { shrani(items.map(n => n.id === id ? { ...n, opravljeno: !n.opravljeno } : n)) }
  function izbrisi(id)  { shrani(items.filter(n => n.id !== id)) }

  const opravljenih = items.filter(n => n.opravljeno).length

  return (
    <div className="kartica" style={{ marginBottom: 0 }}>
      <div className="dash-kartica-naslov" style={{ justifyContent: 'space-between' }}>
        <span>Danes naredim</span>
        {items.length > 0 && (
          <span style={{ fontSize: '0.75rem', fontFamily: 'var(--mono)', color: 'var(--besedilo3)' }}>
            {opravljenih}/{items.length}
          </span>
        )}
      </div>
      <form onSubmit={dodaj} style={{ display: 'flex', gap: 8, marginBottom: 10 }}>
        <input
          className="vhod"
          style={{ flex: 1, fontSize: '0.875rem', padding: '8px 12px' }}
          placeholder="Dodaj nalogo za danes…"
          value={vhod}
          onChange={e => setVhod(e.target.value)}
        />
        <button type="submit" className="gumb gumb-primarni" style={{ padding: '8px 14px', flexShrink: 0 }}>
          <i className="ti ti-plus" />
        </button>
      </form>
      {items.length === 0 ? (
        <p style={{ color: 'var(--besedilo3)', fontSize: '0.85rem', fontStyle: 'italic' }}>Danes ni nalog. Dodaj kaj!</p>
      ) : (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 2 }}>
          {items.map(n => (
            <div key={n.id} style={{
              display: 'flex', alignItems: 'center', gap: 9,
              padding: '6px 0', borderBottom: '1px solid var(--rob)',
            }}>
              <button
                className={`naloga-krogec ${n.opravljeno ? 'oznacen' : ''}`}
                style={{ width: 18, height: 18, flexShrink: 0 }}
                onClick={() => preklopi(n.id)}
              >
                {n.opravljeno && <i className="ti ti-check" style={{ fontSize: '0.65rem', color: '#fff' }} />}
              </button>
              <span style={{
                fontSize: '0.875rem', flex: 1,
                textDecoration: n.opravljeno ? 'line-through' : 'none',
                opacity: n.opravljeno ? 0.5 : 1, color: 'var(--besedilo1)',
              }}>
                {n.besedilo}
              </span>
              <button
                className="gumb-ikona"
                style={{ width: 22, height: 22, color: 'var(--rdeca)' }}
                onClick={() => izbrisi(n.id)}
              >
                <i className="ti ti-x" style={{ fontSize: '0.65rem' }} />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── Widget konfiguracija panel ────────────────────────────────────────────────
function DashNastavi({ widgeti, onSprememba, onZapri }) {
  return (
    <div className="dash-nastavi-okvir">
      <div className="dash-nastavi-glava">
        <span style={{ fontWeight: 700, fontSize: '0.9rem' }}>
          <i className="ti ti-layout-grid" style={{ marginRight: 6 }} />Prikaži razdelke
        </span>
        <button className="gumb-ikona" onClick={onZapri}><i className="ti ti-x" /></button>
      </div>
      <div className="dash-nastavi-seznam">
        {Object.entries(WIDGET_IMENA).map(([k, ime]) => (
          <label key={k} className="dash-nastavi-vnos">
            <input
              type="checkbox"
              checked={!!widgeti[k]}
              onChange={() => onSprememba({ ...widgeti, [k]: !widgeti[k] })}
            />
            <span>{ime}</span>
          </label>
        ))}
      </div>
    </div>
  )
}

// ── Habit Tracker ─────────────────────────────────────────────────────────────
const NAVADE_SEZNAM = [
  { id: 'ucenje',  ime: 'Učil sem se',       ikona: '📚' },
  { id: 'zapiski', ime: 'Ponovil zapiske',    ikona: '📝' },
  { id: 'naloge',  ime: 'Rešil naloge',       ikona: '✅' },
  { id: 'branje',  ime: 'Prebral gradivo',    ikona: '📖' },
  { id: 'vadba',   ime: 'Gibanje / sprehod',  ikona: '🏃' },
]

function HabitTracker() {
  const danes = new Date().toISOString().slice(0, 10)

  const [stanje, setStanje] = useState(() => {
    try {
      const vse = JSON.parse(localStorage.getItem('studyos-navade') || '{}')
      return vse[danes] || {}
    } catch { return {} }
  })

  function preklopi(id) {
    setStanje(prev => {
      const novo = { ...prev, [id]: !prev[id] }
      try {
        const vse = JSON.parse(localStorage.getItem('studyos-navade') || '{}')
        vse[danes] = novo
        // Ohrani samo zadnjih 30 dni
        const kljuci = Object.keys(vse).sort().slice(-30)
        const ocisceno = Object.fromEntries(kljuci.map(k => [k, vse[k]]))
        localStorage.setItem('studyos-navade', JSON.stringify(ocisceno))
      } catch {}
      return novo
    })
  }

  const opravljenih = NAVADE_SEZNAM.filter(n => stanje[n.id]).length
  const vseh = NAVADE_SEZNAM.length
  const odstotek = Math.round((opravljenih / vseh) * 100)

  return (
    <div className="kartica">
      <div className="dash-kartica-naslov">
                Dnevne navade
        <span style={{ marginLeft: 'auto', fontSize: '0.75rem', color: 'var(--besedilo3)', fontFamily: 'var(--mono)' }}>
          {opravljenih}/{vseh}
        </span>
      </div>

      {/* Progress bar */}
      <div style={{ height: 4, background: 'var(--ozadje3)', borderRadius: 4, marginBottom: 12, overflow: 'hidden' }}>
        <div style={{
          height: '100%', borderRadius: 4, transition: 'width 0.4s ease',
          width: `${odstotek}%`,
          background: opravljenih === vseh ? 'var(--zelena)' : 'var(--modra)',
        }} />
      </div>

      <div>
        {NAVADE_SEZNAM.map(n => {
          const done = !!stanje[n.id]
          return (
            <button key={n.id} className={`navada-vrsta ${done ? 'opravljen' : ''}`} aria-pressed={done} onClick={() => preklopi(n.id)}>
              <span className="danes-kljukica"><i className="ti ti-check" /></span>
              <span>{n.ime}</span>
              <Ikona e={n.ikona} />
            </button>
          )
        })}
      </div>

      {opravljenih === vseh && (
        <div style={{
          textAlign: 'center', padding: '10px 0 2px',
          fontSize: '0.85rem', color: 'var(--zelena)', fontWeight: 600,
        }}>
          Odličen dan — vse navade opravljene!
        </div>
      )}
    </div>
  )
}

// ── Sticky Notes ─────────────────────────────────────────────────────────────
const STICKY_KLJUC = 'studyos-sticky-notes'
const STICKY_BARVE = ['#FEF08A','#BBF7D0','#BAE6FD','#FCA5A5','#DDD6FE','#FED7AA']

function beriSticky() { try { return JSON.parse(localStorage.getItem(STICKY_KLJUC) || '[]') } catch { return [] } }

function StickyNotes() {
  const [notes,    setNotes]    = useState(beriSticky)
  const [nov,      setNov]      = useState('')
  const [novBarva, setNovBarva] = useState(STICKY_BARVE[0])
  const [urediId,  setUrediId]  = useState(null)
  const [urediTxt, setUrediTxt] = useState('')

  function shrani(seznam) { setNotes(seznam); try { localStorage.setItem(STICKY_KLJUC, JSON.stringify(seznam)) } catch {} }

  function dodaj() {
    if (!nov.trim()) return
    shrani([...notes, { id: Date.now(), besedilo: nov.trim(), barva: novBarva, ustvarjen: new Date().toISOString() }])
    setNov('')
  }

  function izbrisi(id) { shrani(notes.filter(n => n.id !== id)) }

  function shraniUredi(id) {
    shrani(notes.map(n => n.id === id ? { ...n, besedilo: urediTxt } : n))
    setUrediId(null)
  }

  return (
    <div className="kartica">
      <div className="dash-kartica-naslov">
        Listki
      </div>

      {/* Vhod za novo */}
      <div style={{ display:'flex', gap:8, marginBottom:12, alignItems:'flex-start' }}>
        <textarea
          className="vhod"
          rows={2}
          placeholder="Dodaj opomnik…"
          value={nov}
          onChange={e => setNov(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && !e.shiftKey && (e.preventDefault(), dodaj())}
          style={{ flex:1, resize:'none', fontSize:'0.85rem' }}
        />
        <div style={{ display:'flex', flexDirection:'column', gap:4 }}>
          <div style={{ display:'flex', gap:4, flexWrap:'wrap', width:80 }}>
            {STICKY_BARVE.map(b => (
              <button key={b} onClick={() => setNovBarva(b)} style={{
                width:18, height:18, borderRadius:'50%', background:b,
                border: novBarva === b ? '2px solid var(--besedilo1)' : '1.5px solid transparent',
                cursor:'pointer', padding:0,
              }} />
            ))}
          </div>
          <button className="gumb gumb-primarni" style={{ padding:'6px 10px', fontSize:'0.8rem' }} onClick={dodaj}>
            <i className="ti ti-plus" />
          </button>
        </div>
      </div>

      {/* Prikaz */}
      {notes.length === 0 ? (
        <p style={{ color:'var(--besedilo3)', fontSize:'0.82rem', fontStyle:'italic' }}>Zapiši si nekaj na hitro.</p>
      ) : (
        <div style={{ display:'flex', flexWrap:'wrap', gap:8 }}>
          {notes.map(n => (
            <div key={n.id} style={{
              background:n.barva, borderRadius:8, padding:'10px 12px',
              minWidth:120, maxWidth:200, flex:'1 1 120px',
              position:'relative', boxShadow:'2px 2px 6px rgba(0,0,0,0.12)',
            }}>
              {urediId === n.id ? (
                <>
                  <textarea autoFocus rows={3} value={urediTxt} onChange={e => setUrediTxt(e.target.value)}
                    style={{ width:'100%', background:'transparent', border:'none', resize:'none', fontSize:'0.82rem', color:'#1e293b', outline:'none', fontFamily:'inherit' }} />
                  <div style={{ display:'flex', gap:4, marginTop:4 }}>
                    <button onClick={() => shraniUredi(n.id)} style={{ fontSize:'0.7rem', background:'#00000020', border:'none', borderRadius:4, padding:'2px 8px', cursor:'pointer' }}>Shrani</button>
                    <button onClick={() => setUrediId(null)} style={{ fontSize:'0.7rem', background:'transparent', border:'none', cursor:'pointer', color:'#64748b' }}>✕</button>
                  </div>
                </>
              ) : (
                <>
                  <p style={{ fontSize:'0.82rem', color:'#1e293b', margin:0, whiteSpace:'pre-wrap', lineHeight:1.4 }}>{n.besedilo}</p>
                  <div style={{ display:'flex', gap:4, marginTop:6, justifyContent:'flex-end' }}>
                    <button onClick={() => { setUrediId(n.id); setUrediTxt(n.besedilo) }} style={{ background:'transparent', border:'none', cursor:'pointer', fontSize:'0.7rem', color:'#64748b' }}>
                      <i className="ti ti-edit" />
                    </button>
                    <button onClick={() => izbrisi(n.id)} style={{ background:'transparent', border:'none', cursor:'pointer', fontSize:'0.7rem', color:'#ef4444' }}>
                      <i className="ti ti-trash" />
                    </button>
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

// ── AI Povzetek dneva ─────────────────────────────────────────────────────────
const AI_POV_KLJUC = 'studyos-ai-povzetek-danes'

function AIPovzetekDneva({ naloge, urnik }) {
  const [besedilo, setBesedilo] = useState(() => {
    try {
      const s = JSON.parse(localStorage.getItem(AI_POV_KLJUC) || 'null')
      if (s && s.datum === new Date().toISOString().slice(0, 10)) return s.tekst
    } catch {}
    return null
  })
  const [nalaga, setNalaga] = useState(false)

  async function generiraj() {
    setNalaga(true)
    try {
      const danes = new Date().toISOString().slice(0, 10)
      const dnevUrnike = urnik.filter(u => {
        const dn = ['ponedeljek','torek','sreda','četrtek','petek','sobota','nedelja']
        return u.dan === dn[new Date().getDay() === 0 ? 6 : new Date().getDay() - 1]
      })
      const dnevNaloge = naloge.filter(n => !n.opravljeno && n.rok && n.rok.slice(0,10) <= danes)
      const aktivneNaloge = naloge.filter(n => !n.opravljeno).slice(0, 5)

      const prompt = `Danes je ${new Date().toLocaleDateString('sl-SI', { weekday:'long', day:'numeric', month:'long', year:'numeric' })}.

Urnik danes: ${dnevUrnike.length > 0 ? dnevUrnike.map(u => `${uraMin(u.ura)} ${u.naslov || u.predmet}`).join(', ') : 'ni ur'}
Zamujene naloge: ${dnevNaloge.map(n => n.besedilo).join(', ') || 'ni'}
Aktivne naloge: ${aktivneNaloge.map(n => `${n.besedilo}${n.rok ? ` (rok: ${n.rok.slice(0,10)})` : ''}`).join(', ') || 'ni'}

Napiši kratek, motivacijski povzetek dneva v 3–4 stavkih. Poudari kaj je nujno danes. Bodi konkreten in pozitiven.`

      const odgovor = await aiRazgovor(null, [{ role:'user', content: prompt }])
      setBesedilo(odgovor)
      try { localStorage.setItem(AI_POV_KLJUC, JSON.stringify({ datum: danes, tekst: odgovor })) } catch {}
    } catch (e) {
      setBesedilo(`Napaka: ${e.message}`)
    }
    setNalaga(false)
  }

  return (
    <div className="kartica">
      <div className="dash-kartica-naslov" style={{ justifyContent:'space-between' }}>
        <span>AI povzetek dneva</span>
        <button
          className="gumb gumb-sekundarni"
          style={{ padding:'5px 12px', fontSize:'0.78rem' }}
          onClick={generiraj}
          disabled={nalaga}
        >
          {nalaga
            ? <><div className="nalagalnik" style={{ width:12, height:12, borderWidth:2 }} /> Generiram…</>
            : <><i className="ti ti-refresh" /> {besedilo ? 'Osveži' : 'Generiraj'}</>
          }
        </button>
      </div>
      {besedilo ? (
        <p style={{ fontSize:'0.875rem', lineHeight:1.65, color:'var(--besedilo1)', margin:0 }}>{besedilo}</p>
      ) : (
        <p style={{ color:'var(--besedilo3)', fontSize:'0.85rem', fontStyle:'italic' }}>
          Umetna inteligenca iz urnika in nalog sestavi kratek pregled dneva.
        </p>
      )}
    </div>
  )
}

// ── Glavna stran ──────────────────────────────────────────────────────────────
export default function Dashboard() {
  const { aktivniPredmet, setStran, predmeti } = useApp()
  const nalogeRef = useRef(null)
  useZdrs(nalogeRef)
  const [zapiski,  setZapiski]  = useState([])
  const [naloge,   setNaloge]   = useState([])
  const [dogodki,  setDogodki]  = useState([])
  const [nalaga,   setNalaga]   = useState(true)
  const [widgeti,  setWidgeti]  = useState(beriWidgete)
  const [nastaviOdprt, setNastaviOdprt] = useState(false)

  useEffect(() => { belezidanes() }, [])

  useEffect(() => {
    Promise.all([pridobiZapiske(), pridobiNaloge(), pridobiUrnik()])
      .then(([z, n, u]) => { setZapiski(z); setNaloge(n); setDogodki(ureTedna(u)) })
      .finally(() => setNalaga(false))
  }, [])

  // Brskalniška obvestila za roke
  useEffect(() => {
    if (!naloge.length) return
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    const danes = new Date(); danes.setHours(0, 0, 0, 0)
    naloge
      .filter(n => !n.opravljeno && n.rok)
      .forEach(n => {
        const rok = new Date(n.rok); rok.setHours(0, 0, 0, 0)
        const diff = Math.round((rok - danes) / 86400000)
        const kljuc = `studyos-obv-${n._id}-${danes.toISOString().slice(0, 10)}`
        if (localStorage.getItem(kljuc)) return
        if (diff === 0 || diff === 1) {
          localStorage.setItem(kljuc, '1')
          const kdaj = diff === 0 ? 'danes' : 'jutri'
          new Notification('Rok za nalogo!', { body: `"${n.besedilo}" — rok je ${kdaj}!` })
        }
      })
  }, [naloge])

  function shraniWidgete(w) { setWidgeti(w); hraniWidgete(w) }

  async function preklopi(naloga) {
    const pos = await preklopiOpravljenost(naloga._id, !naloga.opravljeno)
    if (pos) setNaloge(ns => ns.map(n => n._id === pos._id ? pos : n))
  }

  if (nalaga) return <div className="nalagalnik" />

  const streak = izracunajStreak()
  const opravljenih     = naloge.filter(n => n.opravljeno).length
  const neopravljenih   = naloge.filter(n => !n.opravljeno).length
  const danesDan        = new Date().getDay() === 0 ? 6 : new Date().getDay() - 1
  const danasnjiDogodki = dogodki.filter(d => d.dan === danesDan)

  const aktivneNaloge = naloge
    .filter(n => !n.opravljeno)
    .sort((a, b) => (a.rok || '9').localeCompare(b.rok || '9') || PRIORITETA_VRSTNI_RED[a.prioriteta] - PRIORITETA_VRSTNI_RED[b.prioriteta])
    .slice(0, 6)

  const zadnjiZapisekId = localStorage.getItem('studyos-zadnji-zapisek')
  const zadnjiZapisek   = zapiski.find(z => z._id === zadnjiZapisekId) || zapiski[0]

  const naslednjRok = naloge
    .filter(n => !n.opravljeno && n.rok)
    .map(n => ({ ...n, msRok: new Date(n.rok).getTime() }))
    .sort((a, b) => a.msRok - b.msRok)[0]

  const predmetStatistike = predmeti
    .map(p => ({
      ...p,
      zapiskov: zapiski.filter(z => z.predmet === p.id).length,
      nalog:    naloge.filter(n => n.predmet === p.id && !n.opravljeno).length,
      ur:       dogodki.filter(d => d.predmet === p.id).length,
    }))
    .filter(p => p.zapiskov > 0 || p.nalog > 0 || p.ur > 0)

  const sesije = (() => { try { return JSON.parse(localStorage.getItem('studyos-pomo-sesije') || '[]').filter(x => x.tip === 'fokus') } catch { return [] } })()
  const fokusDnevi = zadnjiDnevi(7).map(({ kljuc, datum }, i) => ({
    kljuc, zdaj: i === 6, oznaka: DAN_KRATKO[datum.getDay()], opis: datum.toLocaleDateString('sl-SI'),
    n: sesije.filter(x => new Date(x.zacetek).toISOString().slice(0, 10) === kljuc).reduce((a, x) => a + (x.trajanje || 0), 0),
  }))
  const povzetek = [
    slovenskiDatum().replace(/^./, c => c.toUpperCase()) + '.',
    neopravljenih ? `${neopravljenih % 100 === 1 ? 'Čaka' : neopravljenih % 100 === 2 ? 'Čakata' : neopravljenih % 100 < 5 ? 'Čakajo' : 'Čaka'} ${oblika(neopravljenih, 'naloga', 'nalogi', 'naloge', 'nalog')}.` : 'Vse naloge so opravljene.',
  ].join(' ')

  return (
    <Stran
      naslov={pozdrav()}
      povzetek={povzetek}
      stolpci="tri"
      orodja={<button className="gumb gumb-sekundarni" aria-expanded={nastaviOdprt} onClick={() => setNastaviOdprt(o => !o)}><i className="ti ti-adjustments" /> Prilagodi</button>}
      pas={<>
        <Stevilke vrednosti={[
          { n: streak, opis: oblika(streak, 'dan zapored', 'dneva zapored', 'dni zapored', 'dni zapored').replace(/^\d+ /, '') },
          { n: zapiski.length, opis: 'zapiskov' },
          { n: `${opravljenih}/${naloge.length}`, opis: 'opravljenih nalog' },
          { n: dogodki.reduce((a, d) => a + (d.trajanje || 1), 0), opis: 'ur na teden' },
        ]} />
        {widgeti.pomo_graf && fokusDnevi.some(d => d.n) && <figure><figcaption>Minute fokusa, zadnjih 7 dni</figcaption><Stolpci podatki={fokusDnevi} /></figure>}
      </>}
    >
      {nastaviOdprt && <DashNastavi widgeti={widgeti} onSprememba={shraniWidgete} onZapri={() => setNastaviOdprt(false)} />}
      <section>
        {widgeti.navade && <HabitTracker />}
        {widgeti.cilji && <CiljiWidget />}
        <StickyNotes />
      </section>
      <section>
        {widgeti.rok && naslednjRok && (
          <div className="kartica">
            <div className="dash-kartica-naslov">Naslednji rok</div>
            <OdstevalnikRoka naloga={naslednjRok} />
          </div>
        )}
        {widgeti.naloge && (
          <div className="kartica" ref={nalogeRef}>
            <div className="dash-kartica-naslov">Odprte naloge<button className="povezava" onClick={() => setStran('naloge')}>Vse naloge</button></div>
            {aktivneNaloge.length === 0 ? <p className="tiho">Vse naloge so opravljene.</p> : aktivneNaloge.map(n => (
              <div key={n._id} data-id={n._id} className="danes-rok">
                <button className="danes-kljukica" aria-label="Označi kot opravljeno" onClick={async e => { await narisiKljukico(e.currentTarget, e.currentTarget.nextElementSibling); preklopi(n) }}><i className="ti ti-check" /></button>
                <span className="danes-naziv">{n.besedilo}</span>
                {n.rok && <span className="danes-cez">{new Date(n.rok).toLocaleDateString('sl-SI', { day: 'numeric', month: 'short' })}</span>}
              </div>
            ))}
          </div>
        )}
        {widgeti.fokus_seznam && <FokusSeznam />}
        <AIPovzetekDneva naloge={naloge} urnik={dogodki} />
      </section>
      <section>
        {widgeti.nadaljuj && zadnjiZapisek && (
          <div className="kartica">
            <div className="dash-kartica-naslov">Nadaljuj zapisek</div>
            <button className="nadaljuj" onClick={() => setStran('zapiski')}>
              <i className="ti ti-note" /><span>{zadnjiZapisek.naslov}</span><i className="ti ti-arrow-right" />
            </button>
          </div>
        )}
        {widgeti.urnik && (
          <div className="kartica">
            <div className="dash-kartica-naslov">Današnje ure<button className="povezava" onClick={() => setStran('urnik')}>Urnik</button></div>
            {danasnjiDogodki.length === 0 ? <p className="tiho">Danes ni ur.</p> : [...danasnjiDogodki].sort((a, b) => a.ura - b.ura).map(d => (
              <div key={d._id} className="danes-rok">
                <span className="pika" style={{ background: barvaUre(d, predmeti) }} />
                <span className="danes-naziv">{d.naslov}</span>
                <span className="danes-cez">{uraMin(d.ura)} do {uraMin(d.ura + (d.trajanje || 1))}</span>
              </div>
            ))}
          </div>
        )}
        {widgeti.statistike && predmetStatistike.length > 0 && (
          <div className="kartica">
            <div className="dash-kartica-naslov">Predmeti</div>
            {predmetStatistike.map(p => {
              const vse = naloge.filter(n => n.predmet === p.id), opr = vse.filter(n => n.opravljeno).length
              return (
                <div key={p.id} className="predmet-vrsta">
                  <span style={{ color: p.barva }}><Ikona e={p.ikona} /></span>
                  <b>{p.ime}</b>
                  <small>{oblika(p.zapiskov, 'zapisek', 'zapiska', 'zapiski', 'zapiskov')}</small>
                  <small>{vse.length ? `${opr}/${vse.length} nalog` : 'brez nalog'}</small>
                  <i><i style={{ width: `${vse.length ? opr / vse.length * 100 : 0}%`, background: p.barva }} /></i>
                </div>
              )
            })}
          </div>
        )}
        {widgeti.aktivnost && (
          <div className="kartica">
            <div className="dash-kartica-naslov">Aktivnost, zadnjih 10 tednov</div>
            <AktivnostMreza zapiski={zapiski} naloge={naloge} />
          </div>
        )}
      </section>
    </Stran>
  )
}
