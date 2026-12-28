// © 2026 Domen Arnuš. Vse pravice pridržane.
// Današnji dan na enem zaslonu: urnik, roki in kaj se učiti.
import { ureDneva, dodajDni, iso, uraMin, zapisCasa } from '../teden.js'
import { useState, useEffect, useMemo, useRef } from 'react'
import { useApp } from '../App.jsx'
import { pridobiUrnik, pridobiNaloge, pridobiZapiske, ustvariNalogo, preklopiOpravljenost } from '../api.js'
import { karticeZaDanes } from '../spacedRepetition.js'
import { barvaUre } from '../barve.js'
import { Skica, useLetUr } from '../vstop.jsx'
import { narisiKljukico, dopolniDan } from '../animacije.jsx'
import Ikona from '../components/Ikona.jsx'

const DAN = 86400000

const beri = (k, privzeto = []) => { try { return JSON.parse(localStorage.getItem(k)) ?? privzeto } catch { return privzeto } }
const polnoc = d => { const x = new Date(d); x.setHours(0, 0, 0, 0); return x }
const cezDni = d => Math.round((polnoc(d) - polnoc(Date.now())) / DAN)
const lokalniDatum = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
const oblika = (n, ena, dve, tri, vec) => { const o = n % 100; return `${n} ${o === 1 ? ena : o === 2 ? dve : o === 3 || o === 4 ? tri : vec}` }
const dni = n => oblika(n, 'dan', 'dneva', 'dni', 'dni')
const kdaj = n => n < 0 ? `zamuja ${dni(-n)}` : n === 0 ? 'danes' : n === 1 ? 'jutri' : `čez ${dni(n)}`
const barvaBesedila = b => `color-mix(in srgb, ${b} 72%, var(--besedilo1))`

// ── Časovnica dneva: ure od leve proti desni in črta za trenutni čas ─────────
function Casovnica({ ure, naslednja, zdaj, predmeti, odpri }) {
  const okvir = useRef(null)
  useLetUr(okvir, ure)
  const od = zdaj >= 6 ? Math.min(8, Math.floor(zdaj)) : 8
  const doUre = Math.min(24, Math.max(16, ...ure.map(u => u.ura + u.trajanje), zdaj >= 6 ? Math.ceil(zdaj + 0.2) : 0))
  const x = h => `${(h - od) / (doUre - od) * 100}%`
  // ure, ki se prekrivajo, gredo ena pod drugo
  const vrste = []
  const mesto = ure.map(u => {
    let v = vrste.findIndex(konec => konec <= u.ura)
    if (v < 0) v = vrste.length
    vrste[v] = u.ura + u.trajanje
    return v
  })
  useEffect(() => {
    const el = okvir.current
    if (el) el.scrollLeft = (zdaj - od) / (doUre - od) * el.scrollWidth - el.clientWidth / 3
  }, [])
  return (
    <div className="casovnica" ref={okvir}>
      <div className="casovnica-trak" style={{ '--ur': doUre - od }}>
        {Array.from({ length: doUre - od + 1 }, (_, i) => <span key={i} className="cas-ura" style={{ '--d': i / (doUre - od), left: x(od + i), opacity: Math.abs(zdaj - od - i) < 0.35 ? 0 : undefined }}>{od + i}</span>)}
        <div className="cas-bloki">
          {!ure.length && (
            <p>{naslednja ? <>Danes ni ur. Naslednja je <b>{naslednja.naslov}</b>, {naslednja.kdaj} ob {uraMin(naslednja.ura)}.</> : <>Urnik je še prazen. <button onClick={odpri}>Vnesi prvo uro</button></>}</p>
          )}
          {ure.map((u, i) => {
            const konec = u.ura + u.trajanje, poteka = zdaj >= u.ura && zdaj < konec
            return (
              <button key={u._id} data-ura={u._id} className={zdaj >= konec ? 'mimo' : poteka ? 'poteka' : ''} onClick={odpri} title={[u.naslov, u.vrsta, zapisCasa(u), u.prostor, u.izvajalec].filter(Boolean).join(', ')}
                style={{ '--b': barvaUre(u, predmeti), '--d': (u.ura - od) / (doUre - od), '--do': `${(zdaj - u.ura) / u.trajanje * 100}%`, left: x(u.ura), width: `${u.trajanje / (doUre - od) * 100}%`, top: `${mesto[i] / vrste.length * 100}%`, height: `${100 / vrste.length}%` }}>
                <b>{u.naslov}</b>
                <span>{poteka ? `še ${Math.max(1, Math.round((konec - zdaj) * 60))} min` : `${zapisCasa(u)}${u.prostor ? `, ${u.prostor}` : ''}`}</span>
              </button>
            )
          })}
        </div>
        {zdaj >= od && <div className="cas-zdaj" style={{ '--d': (zdaj - od) / (doUre - od), left: x(zdaj) }}><span>{uraMin(zdaj)}</span></div>}
      </div>
    </div>
  )
}

export default function Danes() {
  const { setStran, predmeti, setAktivniPredmet, setNalogeBadge } = useApp()
  const [cas, setCas] = useState(() => new Date())
  const [urnik, setUrnik] = useState(() => beri('studyos-local-urnik'))
  const [naloge, setNaloge] = useState(() => beri('studyos-local-naloge'))
  const [zapiski, setZapiski] = useState(() => beri('studyos-local-zapiski'))
  const [izpiti, setIzpiti] = useState(() => beri('studyos-izpiti'))
  const [nova, setNova] = useState('')
  const [novaRok, setNovaRok] = useState(() => lokalniDatum())
  const [ravnokar, setRavnokar] = useState(() => new Set())

  useEffect(() => {
    let ziv = true
    pridobiUrnik().then(d => ziv && setUrnik(d))
    pridobiNaloge().then(d => ziv && setNaloge(d))
    pridobiZapiske().then(d => ziv && setZapiski(d))
    const t = setInterval(() => setCas(new Date()), 15000)
    const osvezi = () => setIzpiti(beri('studyos-izpiti'))
    window.addEventListener('studyos:sinhro', osvezi)
    return () => { ziv = false; clearInterval(t); window.removeEventListener('studyos:sinhro', osvezi) }
  }, [])

  useEffect(() => { setNalogeBadge(naloge.filter(n => !n.opravljeno).length) }, [naloge, setNalogeBadge])

  const danIdx = (cas.getDay() + 6) % 7
  const zdaj = cas.getHours() + cas.getMinutes() / 60
  const imeP = id => predmeti.find(p => p.id === id)

  const ure = useMemo(() => ureDneva(urnik, cas).sort((a, b) => a.ura - b.ura || a.trajanje - b.trajanje), [urnik, iso(cas)])
  const naslednja = useMemo(() => {
    for (let i = 1; urnik.length && i < 120; i++) {
      const d = dodajDni(cas, i), [n] = ureDneva(urnik, d).sort((a, b) => a.ura - b.ura)
      if (n) return { ...n, kdaj: i === 1 ? 'jutri' : i < 7 ? `v ${['ponedeljek', 'torek', 'sredo', 'četrtek', 'petek', 'soboto', 'nedeljo'][n.dan]}` : d.toLocaleDateString('sl-SI', { day: 'numeric', month: 'long' }) }
    }
  }, [urnik, iso(cas)])

  const roki = useMemo(() => [
    ...naloge.filter(n => n.rok && (!n.opravljeno || ravnokar.has(n._id))).map(n => ({ id: n._id, naziv: n.besedilo, predmet: n.predmet, n: cezDni(n.rok), opravljeno: n.opravljeno, nujno: n.prioriteta === 'visoka' })),
    ...izpiti.filter(i => i.datum && !i.opravljeno && cezDni(i.datum) >= 0).map(i => ({ id: i._id, naziv: i.naziv, predmet: i.predmet, n: cezDni(i.datum), izpit: true })),
  ].filter(r => r.n <= 14).sort((a, b) => a.n - b.n || !!b.izpit - !!a.izpit || !!b.nujno - !!a.nujno), [naloge, izpiti, ravnokar])

  const predlogi = useMemo(() => {
    const starost = z => Math.floor((Date.now() - new Date(z.updatedAt || z.posodobljen || z.createdAt || Date.now())) / DAN)
    const najstarejsi = id => zapiski.filter(z => z.predmet === id).sort((a, b) => starost(b) - starost(a))[0]
    const seznam = [], porabljeni = new Set()
    const dodaj = (kljuc, p) => { if (!porabljeni.has(kljuc)) { porabljeni.add(kljuc); seznam.push({ kljuc, ...p }) } }
    for (const i of izpiti.filter(i => i.datum && !i.opravljeno && cezDni(i.datum) >= 0 && cezDni(i.datum) <= 21).sort((a, b) => a.datum.localeCompare(b.datum))) {
      dodaj(i.predmet || i._id, { naslov: imeP(i.predmet)?.ime || i.naziv, razlog: `Izpit ${kdaj(cezDni(i.datum))}`, predmet: i.predmet, zapisek: najstarejsi(i.predmet), min: cezDni(i.datum) <= 3 ? 50 : 25 })
    }
    const kartic = karticeZaDanes().length
    if (kartic) dodaj('kartice', { naslov: 'Ponovi kartice', razlog: `${oblika(kartic, 'kartica čaka', 'kartici čakata', 'kartice čakajo', 'kartic čaka')} na ponovitev`, ikona: '🃏', kviz: true, min: Math.max(5, Math.min(25, Math.round(kartic / 2))) })
    const jutri = ureDneva(urnik, dodajDni(cas, 1)).filter(u => u.predmet)
    for (const u of [...ure.filter(u => u.predmet && u.ura > zdaj), ...jutri]) {
      const z = najstarejsi(u.predmet)
      if (z) dodaj(u.predmet, { naslov: imeP(u.predmet)?.ime || u.naslov, razlog: `${u.dan === danIdx ? 'Danes' : 'Jutri'} ob ${uraMin(u.ura)} imaš uro`, predmet: u.predmet, zapisek: z, min: 15 })
    }
    for (const z of [...zapiski].sort((a, b) => starost(b) - starost(a))) {
      if (starost(z) < 7 || seznam.length >= 4) break
      dodaj(z.predmet || z._id, { naslov: imeP(z.predmet)?.ime || z.naslov, razlog: `Zapisek že ${dni(starost(z))} miruje`, predmet: z.predmet, zapisek: z, min: 25 })
    }
    for (const p of predmeti) {
      if (seznam.length >= 4) break
      dodaj(p.id, { naslov: p.ime, razlog: 'Predlog za 25 minut fokusa', predmet: p.id, zapisek: najstarejsi(p.id), min: 25 })
    }
    return seznam.slice(0, 4)
  }, [izpiti, zapiski, urnik, ure, danIdx, predmeti, Math.floor(zdaj)])

  function zacni(p) {
    if (p.kviz) { setStran('kviz'); return }
    if (p.zapisek) localStorage.setItem('studyos-zadnji-zapisek', p.zapisek._id)
    if (p.predmet) setAktivniPredmet(p.predmet)
    window.dispatchEvent(new CustomEvent('studyos:zacni-pomo', { detail: 'tiho' }))
    setStran('zapiski')
  }
  async function dodajNalogo(e) {
    e.preventDefault()
    const besedilo = nova.trim()
    if (!besedilo) return
    setNova('')
    await ustvariNalogo({ besedilo, prioriteta: 'srednja', rok: novaRok || null, predmet: '' })
    setNaloge(beri('studyos-local-naloge'))
  }
  async function odkljukaj(r, gumb) {
    const novo = !r.opravljeno
    preklopiOpravljenost(r.id, novo)
    if (novo) await narisiKljukico(gumb, gumb.closest('.danes-rok').querySelector('.danes-naziv'))
    if (novo) dopolniDan(naloge, r.id)
    setRavnokar(s => new Set(s).add(r.id))
    setNaloge(ns => ns.map(n => n._id === r.id ? { ...n, opravljeno: novo } : n))
  }

  const koraki = [
    { stran: 'urnik', ikona: 'ti-calendar-week', ime: 'Vnesi urnik', zakaj: 'Ure se narišejo na časovnico zgoraj.', je: urnik.length > 0 },
    { stran: 'izpiti', ikona: 'ti-calendar-event', ime: 'Vpiši prvi izpit', zakaj: 'Danes ti potem pove, kaj se učiti.', je: izpiti.length > 0 },
    { stran: 'zapiski', ikona: 'ti-notebook', ime: 'Napiši prvi zapisek', zakaj: 'Shrani se v tvoj račun.', je: zapiski.length > 0 },
    { stran: 'ocene', ikona: 'ti-star', ime: 'Dodaj oceno', zakaj: 'Povprečje se izračuna samo.', je: Object.values(beri('studyos-ocene', {})).some(o => o?.length) },
  ]
  const odprti = roki.filter(r => !r.opravljeno)
  const zamujeni = odprti.filter(r => r.n < 0).length, danesRok = odprti.filter(r => r.n === 0).length
  const trenutna = ure.find(u => zdaj >= u.ura && zdaj < u.ura + u.trajanje), sledi = ure.find(u => u.ura > zdaj)
  const povzetek = [
    trenutna ? `Zdaj poteka ${trenutna.naslov}.` : sledi ? `${sledi.naslov} se začne ob ${uraMin(sledi.ura)}${sledi.prostor ? `, ${sledi.prostor}` : ''}.` : ure.length ? 'Ure za danes so mimo.' : 'Danes ni ur.',
danesRok ? `Danes ${danesRok % 100 === 1 ? 'poteče 1 rok' : danesRok % 100 === 2 ? `potečeta ${danesRok} roka` : danesRok % 100 < 5 && danesRok % 100 > 2 ? `potečejo ${danesRok} roki` : `poteče ${danesRok} rokov`}.` : '',
    zamujeni ? `${oblika(zamujeni, 'naloga zamuja', 'nalogi zamujata', 'naloge zamujajo', 'nalog zamuja')}.` : '',
  ].filter(Boolean).join(' ')

  return (
    <div className="stran-danes">
      <header className="danes-glava">
        <div className="danes-sirina">
          <div className="danes-naslov">
            <h1>{cas.toLocaleDateString('sl-SI', { weekday: 'long', day: 'numeric', month: 'long' }).replace(/^./, c => c.toUpperCase())}</h1>
            <Skica ime="danes" />
            <p>{povzetek}</p>
          </div>
          <Casovnica ure={ure} naslednja={naslednja} zdaj={zdaj} predmeti={predmeti} odpri={() => setStran('urnik')} />
        </div>
      </header>

      <div className="danes-list danes-sirina">
        <section aria-label="Roki">
          <h2>{!roki.length && !koraki.every(k => k.je) ? 'Prvi koraki' : 'Roki'}<button onClick={() => setStran('naloge')}>Vse naloge</button></h2>
          <div className="danes-roki">
            {!roki.length && (koraki.every(k => k.je)
              ? <div className="danes-prazno"><p>V naslednjih 14 dneh ni rokov.</p></div>
              : koraki.map(k => (
                <button key={k.stran} className={`danes-korak ${k.je ? 'je' : ''}`} onClick={() => setStran(k.stran)}>
                  <i className={`ti ${k.je ? 'ti-circle-check' : k.ikona}`} /><span><b>{k.ime}</b><small>{k.zakaj}</small></span><i className="ti ti-chevron-right" />
                </button>
              )))}
            {roki.map(r => {
              const p = imeP(r.predmet)
              return (
                <div key={r.id} className={`danes-rok ${r.opravljeno ? 'opravljen' : ''}`}>
                    {r.izpit
                      ? <i className="ti ti-school" title="Izpit" />
                      : <button className="danes-kljukica" aria-label={r.opravljeno ? 'Označi kot neopravljeno' : 'Označi kot opravljeno'} aria-pressed={!!r.opravljeno} onClick={e => odkljukaj(r, e.currentTarget)}><i className="ti ti-check" /></button>}
                    <button className="danes-naziv" onClick={() => setStran(r.izpit ? 'izpiti' : 'naloge')}>{r.naziv}</button>
                    {p && <span className="danes-predmet"><i style={{ background: p.barva }} />{p.ime}</span>}
                    <span className={`danes-cez ${r.n < 0 ? 'zamuja' : r.n === 0 ? 'zdaj' : ''}`}>{kdaj(r.n)}</span>
                </div>
              )
            })}
          </div>
          <form className="danes-dodaj" onSubmit={dodajNalogo}>
            <input value={nova} onChange={e => setNova(e.target.value)} placeholder="Nova naloga" aria-label="Nova naloga" />
            <input type="date" value={novaRok} onChange={e => setNovaRok(e.target.value)} aria-label="Rok" />
            <button aria-label="Dodaj nalogo" disabled={!nova.trim()}><i className="ti ti-plus" /></button>
          </form>
        </section>

        <section aria-label="Kaj se učiti">
          <h2>Kaj se učiti</h2>
          {predlogi.map((p, i) => {
            const pr = imeP(p.predmet), b = pr?.barva || 'var(--modra)'
            return (
              <article key={p.kljuc} className={i ? '' : 'prvi'} style={{ '--b': b }}>
                <span className="danes-znak" style={{ color: barvaBesedila(b) }}><Ikona e={p.ikona || pr?.ikona || '📝'} /></span>
                <div>
                  <b>{p.naslov}</b>
                  <p>{p.razlog}</p>
                  {p.zapisek && <p className="danes-zapisek"><i className="ti ti-note" />{p.zapisek.naslov}</p>}
                </div>
                <button className={`gumb ${i ? 'gumb-sekundarni' : 'gumb-primarni'}`} onClick={() => zacni(p)}>Začni</button>
              </article>
            )
          })}
        </section>
      </div>
    </div>
  )
}
