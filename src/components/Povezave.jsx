// © 2026 Domen Arnuš. Vse pravice pridržane.
import { useEffect, useState } from 'react'
import { apiKlic, pridobiUrnik } from '../api.js'
import { prikaziObvestilo } from '../toast.js'
import { oblika } from './Stran.jsx'

const klic = (pot, method = 'GET', telo) => apiKlic(`/povezave${pot}`, { method, signal: AbortSignal.timeout(45000), ...(telo && { body: JSON.stringify(telo) }) })
const napaka = e => prikaziObvestilo(e.name === 'TimeoutError' ? 'Traja predolgo, poskusi znova' : e.message, 'napaka')

// Wise piše programe z velikimi črkami; kratice in šifra v oklepaju ostanejo
const lepo = s => s.replace(/\p{L}+/gu, (b, i) => /^(UN|VS|MAG|DR|II|III)$/.test(b) || /\d/.test(s[i + b.length]) ? b : b.toLowerCase()).replace(/\p{L}/u, c => c.toUpperCase())

const Glava = ({ ikona, barva, ime, stanje, povezan, children }) => (
  <div className="pov-glava" data-povezan={povezan || undefined}>
    <i className={`ti ${ikona}`} style={{ '--b': barva }} />
    <div><h3>{ime}</h3><p>{stanje}</p></div>
    {children}
  </div>
)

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
  return <div className="povezave"><Wise w={p.wise} nastavi={setP} naUrnik={naUrnik} /></div>
}
