// © 2026 Domen Arnuš. Vse pravice pridržane.
import { useEffect, useState } from 'react'
import { apiKlic, pridobiUrnik } from '../api.js'
import { prikaziObvestilo } from '../toast.js'
import { oblika } from './Stran.jsx'

const klic = (pot, method = 'GET', telo) => apiKlic(`/povezave${pot}`, { method, signal: AbortSignal.timeout(45000), ...(telo && { body: JSON.stringify(telo) }) })
const napaka = e => prikaziObvestilo(e.name === 'TimeoutError' ? 'Traja predolgo, poskusi znova' : e.message, 'napaka')

// Wise piše programe z velikimi črkami; kratice in šifra v oklepaju ostanejo
const lepo = s => s.replace(/\p{L}+/gu, (b, i) => /^(UN|VS|MAG|DR|II|III)$/.test(b) || /\d/.test(s[i + b.length]) ? b : b.toLowerCase()).replace(/\p{L}/u, c => c.toUpperCase())

const Stikalo = ({ vklop, onVklop, oznaka }) => (
  <label className="stikalo pov-stikalo"><input type="checkbox" checked={vklop} onChange={e => onVklop(e.target.checked)} aria-label={oznaka} /><span className="stikalo-tir" /></label>
)
const Vrstica = ({ opis, podnapis, children }) => (
  <div className="nast-vrstica"><div><b>{opis}</b>{podnapis && <small>{podnapis}</small>}</div><div>{children}</div></div>
)
const Glava = ({ ikona, barva, ime, stanje, povezan, children }) => (
  <div className="pov-glava" data-povezan={povezan || undefined}>
    <i className={`ti ${ikona}`} style={{ '--b': barva }} />
    <div><h3>{ime}</h3><p>{stanje}</p></div>
    {children}
  </div>
)

function Discord({ d, nastavi }) {
  const [naslov, setNaslov] = useState(''), [dela, setDela] = useState(false)
  const naredi = async (f, uspeh) => { setDela(true); try { const r = await f(); if (r?.discord) nastavi(r); if (uspeh) prikaziObvestilo(uspeh, 'uspeh'); return true } catch (e) { napaka(e) } finally { setDela(false) } }
  const spremeni = s => { nastavi(p => ({ ...p, discord: { ...p.discord, ...s } })); naredi(() => klic('/discord', 'PUT', s)) }
  return (
    <section className="pov-del">
      <Glava ikona="ti-brand-discord" barva="#5865F2" ime="Discord" povezan={d.povezan} stanje={d.povezan ? `Povezano: ${d.kanal}` : 'Opomniki za roke, izpite in ure pridejo v tvoj kanal.'}>
        {d.povezan && <button className="gumb gumb-sekundarni" disabled={dela} onClick={() => naredi(() => klic('/discord/poskus', 'POST'), 'Poslano, poglej v Discord')}><i className="ti ti-send" /> Pošlji poskus</button>}
      </Glava>
      {d.napaka && <p className="pov-napaka">{d.napaka}</p>}
      {(!d.povezan || d.napaka) && <>
        <ol className="pov-koraki">
          <li>V Discordu odpri nastavitve kanala in izberi Integracije.</li>
          <li>Klikni Webhooki, nato Nov webhook in Kopiraj URL webhooka.</li>
          <li>Prilepi ga sem. Shrani se v tvoj račun in ga stran nikoli več ne pokaže.</li>
        </ol>
        <form className="pov-vnos" onSubmit={async e => { e.preventDefault(); if (await naredi(() => klic('/discord', 'PUT', { naslov }), 'Discord je povezan')) setNaslov('') }}>
          <input className="vhod" type="password" autoComplete="off" spellCheck="false" value={naslov} onChange={e => setNaslov(e.target.value)} placeholder="https://discord.com/api/webhooks/…" aria-label="URL webhooka" />
          <button className="gumb gumb-primarni" disabled={dela || !naslov.trim()}>{dela ? 'Preverjam' : 'Poveži'}</button>
        </form>
      </>}
      {d.povezan && <>
        <Vrstica opis="Opomniki" podnapis={d.vklopljeno ? 'Pošiljajo se v kanal' : 'Začasno ustavljeni'}><Stikalo vklop={d.vklopljeno} onVklop={v => spremeni({ vklopljeno: v })} oznaka="Opomniki" /></Vrstica>
        <Vrstica opis="Roki nalog" podnapis="V jutranjem pregledu, dva dni prej"><Stikalo vklop={d.roki} onVklop={v => spremeni({ roki: v })} oznaka="Roki nalog" /></Vrstica>
        <Vrstica opis="Izpiti" podnapis="V jutranjem pregledu in večer pred izpitom"><Stikalo vklop={d.izpiti} onVklop={v => spremeni({ izpiti: v })} oznaka="Izpiti" /></Vrstica>
        <Vrstica opis="Ure" podnapis="Pred začetkom vsake ure">
          <div className="pov-dvoje">
            {d.ure && <select className="vhod izbira" value={d.prej} onChange={e => spremeni({ prej: +e.target.value })} aria-label="Koliko prej">{[5, 10, 15, 30, 60].map(m => <option key={m} value={m}>{m} min prej</option>)}</select>}
            <Stikalo vklop={d.ure} onVklop={v => spremeni({ ure: v })} oznaka="Ure" />
          </div>
        </Vrstica>
        <Vrstica opis="Jutranji pregled" podnapis="Ure, roki in izpiti v enem sporočilu">
          <select className="vhod izbira" value={d.zjutraj} onChange={e => spremeni({ zjutraj: +e.target.value })} aria-label="Ob kateri uri">{[5, 6, 7, 8, 9, 10, 11, 12].map(h => <option key={h} value={h}>ob {h}:00</option>)}</select>
        </Vrstica>
        <button className="pov-prekini" onClick={() => naredi(() => klic('/discord', 'DELETE'), 'Discord ni več povezan')}>Prekini povezavo</button>
      </>}
    </section>
  )
}

function Wise({ w, nastavi, naUrnik }) {
  const [odprto, setOdprto] = useState(!w.povezan), [rocno, setRocno] = useState(false), [dela, setDela] = useState('')
  const [programi, setProgrami] = useState(null), [prog, setProg] = useState('')
  const [letniki, setLetniki] = useState(null), [letnik, setLetnik] = useState('')
  const [skupine, setSkupine] = useState(null), [izbrane, setIzbrane] = useState([]), [naslov, setNaslov] = useState('')

  const nalozi = async (pot, nastaviV) => { nastaviV(null); setDela('izbira'); try { nastaviV(await klic(`/wise/izbira?sola=feri${pot}`)) } catch (e) { napaka(e); nastaviV([]); if (!pot) setRocno(true) } finally { setDela('') } }
  useEffect(() => { if (odprto && !programi) nalozi('', setProgrami) }, [odprto])
  const izberiProg = v => { setProg(v); setLetnik(''); setLetniki(null); setSkupine(null); setIzbrane([]); if (v) nalozi(`&prog=${encodeURIComponent(v)}`, setLetniki) }
  const izberiLetnik = v => { setLetnik(v); setSkupine(null); setIzbrane([]); if (v) nalozi(`&prog=${encodeURIComponent(prog)}&letnik=${encodeURIComponent(v)}`, setSkupine) }
  // podskupina brez glavne skupine ne bi imela predavanj, zato se glavna doda sama
  const preklopi = i => setIzbrane(s => {
    const g = skupine[i], ima = s.includes(g.id)
    if (ima) return s.filter(x => x !== g.id)
    const glavna = g.pod && skupine.slice(0, i).reverse().find(x => !x.pod)
    return [...new Set([...s, ...(glavna ? [glavna.id] : []), g.id])]
  })
  async function shrani(telo) {
    setDela('uvoz')
    try { const r = await klic('/wise', 'PUT', telo); nastavi(r); setOdprto(false); await pridobiUrnik(); prikaziObvestilo(`V urniku je ${oblika(r.wise.ur, 'ura', 'uri', 'ure', 'ur')} iz Wise`, 'uspeh') } catch (e) { napaka(e) } finally { setDela('') }
  }
  async function drugo(pot, method, uspeh) { setDela('uvoz'); try { nastavi(await klic(pot, method)); await pridobiUrnik(); prikaziObvestilo(uspeh, 'uspeh') } catch (e) { napaka(e) } finally { setDela('') } }
  const osvezeno = w.osvezeno && new Date(w.osvezeno).toLocaleString('sl-SI', { day: 'numeric', month: 'numeric', hour: '2-digit', minute: '2-digit' })

  return (
    <section className="pov-del">
      <Glava ikona="ti-calendar-week" barva="#0F766E" ime="Wise Timetable" povezan={w.povezan}
        stanje={w.povezan ? `${w.ime}: ${oblika(w.ur, 'ura', 'uri', 'ure', 'ur')} naprej, osveženo ${osvezeno}` : 'Tvoj urnik s fakultete, s predavalnicami. Spremembe pridejo same.'}>
        {w.povezan && <button className="gumb gumb-sekundarni" disabled={!!dela} onClick={() => drugo('/wise/osvezi', 'POST', 'Urnik je osvežen')}><i className="ti ti-refresh" /> Osveži</button>}
        {w.povezan && <button className="gumb gumb-primarni" onClick={naUrnik}>Odpri urnik</button>}
      </Glava>
      {w.napaka && <p className="pov-napaka">{w.napaka}</p>}
      {odprto && !rocno && <div className="pov-izbira">
        <select className="vhod izbira" value={prog} onChange={e => izberiProg(e.target.value)} disabled={!programi?.length} aria-label="Študijski program">
          <option value="">{programi ? programi.length ? 'Izberi program' : 'Programov ni bilo mogoče prebrati' : 'Berem programe FERI'}</option>
          {programi?.map(p => <option key={p.id} value={p.id}>{lepo(p.ime)}</option>)}
        </select>
        <select className="vhod izbira" value={letnik} onChange={e => izberiLetnik(e.target.value)} disabled={!letniki?.length} aria-label="Letnik">
          <option value="">Letnik</option>
          {letniki?.map(p => <option key={p.id} value={p.id}>{p.ime}</option>)}
        </select>
        {letnik && <div className="pov-skupine" aria-busy={!skupine}>
          {skupine?.map((s, i) => <button key={s.id} style={{ '--n': i }} className={s.pod ? 'pod' : ''} aria-pressed={izbrane.includes(s.id)} onClick={() => preklopi(i)}>{izbrane.includes(s.id) && <i className="ti ti-check" />}{s.ime}</button>)}
          {skupine && !skupine.length && <p>Za ta letnik Wise nima skupin.</p>}
        </div>}
        {izbrane.length > 0 && <button className="gumb gumb-primarni" disabled={!!dela} onClick={() => shrani({ sola: 'feri', skupine: izbrane, ime: skupine.filter(s => izbrane.includes(s.id)).map(s => s.ime).join(', ') })}>{dela === 'uvoz' ? 'Prenašam urnik' : 'Prenesi urnik'}</button>}
      </div>}
      {odprto && rocno && <form className="pov-vnos" onSubmit={e => { e.preventDefault(); shrani({ naslov }) }}>
        <input className="vhod" value={naslov} onChange={e => setNaslov(e.target.value)} placeholder="Poročila, Dodaj v koledar, Kopiraj povezavo" aria-label="Povezava do koledarja" />
        <button className="gumb gumb-primarni" disabled={!!dela || !naslov.trim()}>{dela === 'uvoz' ? 'Prenašam' : 'Prenesi'}</button>
      </form>}
      <div className="pov-noga">
        {odprto ? <button onClick={() => setRocno(r => !r)}>{rocno ? 'Raje izberi program in skupino' : 'Druga fakulteta? Prilepi povezavo iz Wise'}</button> : <button onClick={() => setOdprto(true)}>Zamenjaj skupino</button>}
        {w.povezan && <button className="pov-prekini" onClick={() => { setOdprto(true); drugo('/wise', 'DELETE', 'Wise ni več povezan') }}>Prekini povezavo</button>}
      </div>
    </section>
  )
}

export default function Povezave({ naUrnik }) {
  const [p, setP] = useState(null), [zakaj, setZakaj] = useState('')
  useEffect(() => { klic('').then(setP).catch(e => setZakaj(e.status === 401 ? 'Za povezave se prijavi v svoj račun.' : 'Ni povezave s strežnikom.')) }, [])
  if (!p) return <p className="nast-uvod" aria-busy={!zakaj}>{zakaj}</p>
  return <div className="povezave"><Wise w={p.wise} nastavi={setP} naUrnik={naUrnik} /><Discord d={p.discord} nastavi={setP} /></div>
}
