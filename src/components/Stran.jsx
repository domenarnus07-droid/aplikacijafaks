// © 2026 Domen Arnuš. Vse pravice pridržane.
// Skupna postavitev vseh strani: temno moder pas z naslovom in glavnim podatkom, čezenj bel list z vsebino.
import { Stej } from '../animacije.jsx'
import { Skica } from '../vstop.jsx'

export default function Stran({ naslov, povzetek, orodja, pas, stolpci = '', className = '', children }) {
  return (
    <div className={`postavitev ${className}`}>
      <header className="danes-glava">
        <div className="danes-sirina">
          <div className="postavitev-naslov">
            <div>
              <h1>{naslov}</h1>
              {povzetek && <p>{povzetek}</p>}
            </div>
            <Skica ime={className.split(' ')[0]} />
            {orodja && <div className="postavitev-orodja">{orodja}</div>}
          </div>
          {pas && <div className="postavitev-pas">{pas}</div>}
        </div>
      </header>
      <div className={`postavitev-list danes-sirina ${stolpci}`}>{children}</div>
    </div>
  )
}

export const Noga = () => <footer className="noga">© {new Date().getFullYear()} Domen Arnuš. Vse pravice pridržane.</footer>

// Velike številke v pasu
export function Stevilke({ vrednosti }) {
  return (
    <dl className="stevilke">
      {vrednosti.map(v => <div key={v.opis}><dd><Stej v={v.n} zamik={v.zamik} /></dd><dt>{v.opis}</dt></div>)}
    </dl>
  )
}

// Stolpci po dnevih, tednih ali predmetih v pasu
export function Stolpci({ podatki, najvec, visina = 62 }) {
  const m = najvec || Math.max(1, ...podatki.map(p => p.n))
  return (
    <div className="stolpci" style={{ '--v': `${visina}px` }}>
      {podatki.map((p, i) => (
        <div key={p.kljuc} style={{ '--i': i }} className={p.zdaj ? 'zdaj' : ''} title={p.opis}>
          <b>{p.n > 0 ? p.napis ?? p.n : ''}</b>
          <i style={{ height: `${p.n > 0 ? Math.max(8, p.n / m * 100) : 0}%`, ...(p.barva && { background: p.barva }) }} />
          <span>{p.oznaka}</span>
        </div>
      ))}
    </div>
  )
}

// Preklop pogledov v pasu ali na listu
export function Preklop({ moznosti, izbrano, izberi, oznaka = 'Pogled' }) {
  return (
    <div className="preklop" role="group" aria-label={oznaka}>
      {moznosti.map(m => (
        <button key={m.k} aria-pressed={izbrano === m.k} title={m.l} onClick={() => izberi(m.k)}>
          {m.ikona && <i className={`ti ${m.ikona}`} />}<span>{m.l}</span>
        </button>
      ))}
    </div>
  )
}

const lokalni = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const zadnjiDnevi = n => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() - (n - 1 - i)); return { kljuc: d.toISOString().slice(0, 10), datum: d } })
export const naslednjiDnevi = n => Array.from({ length: n }, (_, i) => { const d = new Date(); d.setHours(12, 0, 0, 0); d.setDate(d.getDate() + i); return { kljuc: lokalni(d), datum: d } })
export const DAN_KRATKO = ['ned', 'pon', 'tor', 'sre', 'čet', 'pet', 'sob']
export const oblika = (n, ena, dve, tri, vec) => { const o = n % 100; return `${n} ${o === 1 ? ena : o === 2 ? dve : o === 3 || o === 4 ? tri : vec}` }
