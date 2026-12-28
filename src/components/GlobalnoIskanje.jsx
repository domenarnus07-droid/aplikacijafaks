// © 2026 Domen Arnuš. Vse pravice pridržane.
// Iskanje (Ctrl K): strani, zapiski, naloge, izpiti in hitra dejanja. Vse gre tudi s puščicami in Enter.
import { useState, useEffect, useLayoutEffect, useRef, useMemo } from 'react'
import { pridobiZapiske, pridobiNaloge, ustvariZapisek, ustvariNalogo } from '../api.js'
import { prikaziObvestilo } from '../toast.js'

const HITRE = ['danes', 'naloge', 'urnik', 'izpiti', 'ocene', 'nastavitve']
const cisto = t => (t || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
const beri = k => { try { return JSON.parse(localStorage.getItem(k) || '[]') } catch { return [] } }
const datum = d => new Date(d).toLocaleDateString('sl-SI', { day: 'numeric', month: 'long' })

function Poudari({ t, q }) {
  const i = q ? cisto(t).indexOf(cisto(q)) : -1
  return i < 0 ? t : <>{t.slice(0, i)}<mark>{t.slice(i, i + q.length)}</mark>{t.slice(i + q.length)}</>
}

export default function GlobalnoIskanje({ strani, predmeti, temno, setTemno, onZapri, onIzberiZapisek, onNavigiraj }) {
  const [iskanje, setIskanje] = useState('')
  const [zapiski, setZapiski] = useState(() => beri('studyos-local-zapiski'))
  const [naloge, setNaloge] = useState(() => beri('studyos-local-naloge'))
  const [izbran, setIzbran] = useState(0)
  const telo = useRef(null), okno = useRef(null)
  const q = iskanje.trim()

  useEffect(() => { Promise.all([pridobiZapiske(), pridobiNaloge()]).then(([z, n]) => { setZapiski(z); setNaloge(n) }).catch(() => {}) }, [])
  // Okno zraste iz iskalnega polja v glavi
  useLayoutEffect(() => {
    const o = document.querySelector('.glava-iskanje')?.getBoundingClientRect(), el = okno.current
    if (!o?.width || !el || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const c = el.getBoundingClientRect()
    const dx = o.left + o.width / 2 - c.left - c.width / 2
    el.animate([
      { transform: `translate(${dx}px, ${o.top - c.top}px) scale(${o.width / c.width})`, clipPath: `inset(0 0 ${Math.max(0, c.height - o.height * c.width / o.width)}px 0 round 24px)` },
      { transform: 'none', clipPath: 'inset(0 0 0 0 round 18px)' },
    ], { duration: 380, easing: 'cubic-bezier(.32,.72,0,1)' })
  }, [])
  useEffect(() => setIzbran(0), [q])

  async function nov(tip, besedilo) {
    const z = tip === 'zapisek'
      ? await ustvariZapisek({ naslov: besedilo, vsebina: '', oznaka: 'modra', predmet: '' })
      : await ustvariNalogo({ besedilo, prioriteta: 'srednja', predmet: '' })
    if (!z) return
    if (tip === 'zapisek') localStorage.setItem('studyos-zadnji-zapisek', z._id)
    prikaziObvestilo(tip === 'zapisek' ? 'Zapisek ustvarjen' : 'Naloga dodana', 'uspeh')
    onNavigiraj(tip === 'zapisek' ? 'zapiski' : 'naloge')
  }

  const skupine = useMemo(() => {
    const predmet = id => predmeti.find(p => p.id === id)
    const vrstaZapiska = z => {
      const p = predmet(z.predmet), i = q ? cisto(z.vsebina).indexOf(cisto(q)) : -1
      const odlomek = (z.vsebina || '').slice(Math.max(0, i - 24), i + 80).replace(/[#*_>`\n]+/g, ' ').trim()
      return { k: z._id, ikona: 'ti-notebook', barva: p?.barva, ime: z.naslov || 'Brez naslova', opis: i >= 0 && odlomek ? odlomek : p?.ime || '', ob: z.posodobljen || z.ustvarjen ? datum(z.posodobljen || z.ustvarjen) : '', klik: () => { onIzberiZapisek(z); onZapri() } }
    }
    const vrstaStrani = k => ({ k, ikona: strani[k].ikona, ime: strani[k].oznaka, klik: () => onNavigiraj(k) })
    const tema = { k: 'tema', ikona: temno ? 'ti-sun' : 'ti-moon', ime: temno ? 'Svetla tema' : 'Temna tema', klik: () => setTemno(t => !t) }
    if (!q) return [
      ['Nazadnje odprto', [...zapiski].sort((a, b) => new Date(b.posodobljen || b.ustvarjen || 0) - new Date(a.posodobljen || a.ustvarjen || 0)).slice(0, 4).map(vrstaZapiska)],
      ['Pojdi na', HITRE.map(vrstaStrani), 'mreza'],
    ]
    const c = cisto(q), najdi = t => cisto(t).includes(c)
    return [
      ['Strani', [...Object.keys(strani).filter(k => najdi(strani[k].oznaka)).slice(0, 4).map(vrstaStrani), ...(najdi(tema.ime) ? [tema] : [])]],
      ['Zapiski', zapiski.filter(z => najdi(z.naslov) || najdi(z.vsebina)).slice(0, 5).map(vrstaZapiska)],
      ['Naloge', naloge.filter(n => najdi(n.besedilo)).slice(0, 5).map(n => ({ k: n._id, ikona: n.opravljeno ? 'ti-circle-check' : 'ti-circle', barva: predmet(n.predmet)?.barva, ime: n.besedilo, opis: predmet(n.predmet)?.ime || '', ob: n.rok ? datum(n.rok) : '', crtano: n.opravljeno, klik: () => onNavigiraj('naloge') }))],
      ['Izpiti', beri('studyos-izpiti').filter(i => najdi(i.naziv)).slice(0, 4).map(i => ({ k: i._id, ikona: 'ti-calendar-event', barva: predmet(i.predmet)?.barva, ime: i.naziv, opis: predmet(i.predmet)?.ime || '', ob: i.datum ? datum(i.datum) : '', klik: () => onNavigiraj('izpiti') }))],
      ['Ustvari', [
        { k: 'nz', ikona: 'ti-plus', ime: <>Nov zapisek <b>{q}</b></>, klik: () => nov('zapisek', q) },
        { k: 'nn', ikona: 'ti-plus', ime: <>Nova naloga <b>{q}</b></>, klik: () => nov('naloga', q) },
      ]],
    ]
  }, [q, zapiski, naloge, predmeti, strani, temno])   // eslint-disable-line

  const vidne = skupine.filter(s => s[1].length), vse = vidne.flatMap(s => s[1])

  function tipka(e) {
    if (e.key === 'Escape') { e.stopPropagation(); onZapri() }
    const premik = { ArrowDown: 1, ArrowUp: -1 }[e.key]
    if (premik) {
      e.preventDefault()
      const n = (izbran + premik + vse.length) % vse.length
      setIzbran(n)
      telo.current?.querySelector(`[data-n="${n}"]`)?.scrollIntoView({ block: 'nearest' })
    }
    if (e.key === 'Enter' && vse[izbran]) { e.preventDefault(); vse[izbran].klik() }
  }

  let n = -1
  return (
    <div className="iskalnik-ozadje" onMouseDown={e => e.target === e.currentTarget && onZapri()}>
      <div className="iskalnik" ref={okno} role="dialog" aria-label="Iskanje" onKeyDown={tipka}>
        <label className="iskalnik-vrh">
          <i className="ti ti-search" />
          <input autoFocus value={iskanje} onChange={e => setIskanje(e.target.value)} placeholder="Kaj iščeš?" aria-label="Išči" spellCheck="false" />
          <button onClick={() => iskanje ? setIskanje('') : onZapri()} aria-label={iskanje ? 'Počisti' : 'Zapri'}><i className="ti ti-x" /></button>
        </label>
        <div className="iskalnik-telo" ref={telo}>
          {vidne.map(([ime, vrste, razred]) => (
            <section key={ime} className={razred}>
              <h2>{ime}</h2>
              {vrste.map(v => { const i = ++n; return (
                <button key={v.k} data-n={i} className={i === izbran ? 'izbran' : ''} onPointerMove={() => i !== izbran && setIzbran(i)} onClick={v.klik}>
                  <i className={`ti ${v.ikona}`} style={{ color: v.barva }} />
                  <span className={v.crtano ? 'crtano' : ''}>{typeof v.ime === 'string' ? <Poudari t={v.ime} q={q} /> : v.ime}{v.opis && <small><Poudari t={v.opis} q={q} /></small>}</span>
                  {v.ob && <em>{v.ob}</em>}
                </button>
              ) })}
            </section>
          ))}
        </div>
        <div className="iskalnik-dno"><span><kbd>↑</kbd><kbd>↓</kbd> premik</span><span><kbd>Enter</kbd> odpri</span><span><kbd>Esc</kbd> zapri</span></div>
      </div>
    </div>
  )
}
