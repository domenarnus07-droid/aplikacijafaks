// © 2026 Domen Arnuš. Vse pravice pridržane.
// Koliko še potrebujem: sestava ocene za vsak predmet posebej, cilj na lestvici in odgovor za preostale dele.
import { useState } from 'react'
import { Kolesca } from '../animacije.jsx'

const KLJUC = 'studyos-oc-nacrti', KLJUC_FORMULE = 'studyos-oc-formule'
const MEJE = [[6, 50], [7, 60], [8, 70], [9, 80], [10, 90]]
const PREDLOGE = [
  { ime: '2 kolokvija in izpit', deli: [['Kolokvij 1', 25], ['Kolokvij 2', 25], ['Izpit', 50]] },
  { ime: 'Vaje in izpit', deli: [['Vaje', 50], ['Izpit', 50]] },
  { ime: '2 kolokvija', deli: [['Kolokvij 1', 50], ['Kolokvij 2', 50]] },
  { ime: 'Vaje, seminar in izpit', deli: [['Vaje', 30], ['Seminarska', 20], ['Izpit', 50]] },
]

const beri = (k, privzeto) => { try { return JSON.parse(localStorage.getItem(k)) || privzeto } catch { return privzeto } }
const novId = () => Math.random().toString(36).slice(2, 10)
const sestavi = deli => deli.map(([ime, utez]) => ({ id: novId(), ime, utez, dosezeno: '' }))
const stevilo = s => parseFloat(String(s).replace(',', '.'))
const zapis = n => String(Math.round(n * 10) / 10).replace('.', ',')
const ocenaIz = t => MEJE.reduce((o, [g, m]) => t >= m - 1e-6 ? g : o, 5)

// "68", "68,5 %" ali točke "17/25"
export function odstotek(vnos) {
  const s = String(vnos ?? '').replace('%', '').trim()
  if (!s) return null
  const m = s.match(/^(\d+(?:[.,]\d+)?)(?:\s*\/\s*(\d+(?:[.,]\d+)?))?$/)
  if (!m) return NaN
  const n = m[2] ? stevilo(m[1]) / stevilo(m[2]) * 100 : stevilo(m[1])
  return Number.isFinite(n) && n <= 120 ? n : NaN
}

export function izracun(deli) {
  const utezi = deli.map(d => Math.max(0, stevilo(d.utez) || 0)), vsota = utezi.reduce((a, b) => a + b, 0)
  let zbrano = 0, ostane = 0, odprti = []
  deli.forEach((d, i) => {
    const o = odstotek(d.dosezeno), u = vsota ? utezi[i] / vsota * 100 : 0
    if (o === null || Number.isNaN(o)) { ostane += u; if (u) odprti.push(d) } else zbrano += o * u / 100
  })
  return { vsota, zbrano, ostane, odprti, treba: meja => ostane ? Math.max(0, (meja - zbrano) / ostane * 100) : meja <= zbrano + 1e-6 ? 0 : Infinity }
}

export default function KolikoSe({ predmeti, predmet, setPredmet, zapisi }) {
  const [nacrti, setNacrti] = useState(() => beri(KLJUC, {}))
  const [poskus, setPoskus] = useState(null)
  const [zapisano, setZapisano] = useState('')
  const [formule] = useState(() => beri(KLJUC_FORMULE, []))
  const kljuc = predmet || 'splosno'
  const nacrt = nacrti[kljuc] || { cilj: 8, deli: PREDLOGE[0].deli.map(([ime, utez], i) => ({ id: `p${i}`, ime, utez, dosezeno: '' })) }
  const { cilj, deli } = nacrt

  const shrani = sprememba => {
    const novi = { ...nacrti, [kljuc]: { ...nacrt, ...sprememba } }
    setNacrti(novi)
    try { localStorage.setItem(KLJUC, JSON.stringify(novi)) } catch { /* poln pomnilnik */ }
  }
  const popravi = (id, polje, v) => shrani({ deli: deli.map(d => d.id === id ? { ...d, [polje]: v } : d) })

  const { vsota, zbrano, ostane, odprti, treba } = izracun(deli)
  const mejaCilja = MEJE.find(m => m[0] === cilj)[1], potrebno = treba(mejaCilja), najvec = ocenaIz(zbrano + ostane)
  const kje = odprti.length === 1 ? odprti[0].ime || 'Zadnji del' : 'Vsak preostali del'
  const domneva = poskus ?? Math.min(100, Math.max(50, Math.ceil(potrebno))), konec = zbrano + ostane * domneva / 100
  const stanje = !ostane ? 'konec' : potrebno > 100 ? 'ni' : potrebno === 0 ? 'je' : potrebno > 85 ? 'tezko' : 'gre'
  const procent = n => n === 0 ? '✓' : n > 100 ? '–' : `${Math.ceil(n - 1e-6)} %`

  return (
    <div className="koliko">
      <div className="koliko-glava">
        <select className="vhod izbira" aria-label="Predmet" value={predmet} onChange={e => { setPredmet(e.target.value); setPoskus(null) }}>
          {predmeti.map(p => <option key={p.id} value={p.id}>{p.ime}</option>)}
        </select>
        <select className="koliko-predloga" aria-label="Predloga sestave ocene" value="" onChange={e => {
          const [vrsta, i] = e.target.value.split('-')
          shrani({ deli: sestavi(vrsta === 'p' ? PREDLOGE[i].deli : formule[i].komponente.map(k => [k.ime, k.utez])) })
        }}>
          <option value="" disabled>Predloge</option>
          {PREDLOGE.map((p, i) => <option key={p.ime} value={`p-${i}`}>{p.ime}</option>)}
          {formule.map((f, i) => <option key={f.id} value={`f-${i}`}>{f.ime}</option>)}
        </select>
      </div>

      <p className="koliko-odgovor" data-stanje={stanje} aria-live="polite">
        {stanje === 'konec' ? <><strong><Kolesca v={zapis(zbrano)} /> %</strong><span>Končna ocena je {ocenaIz(zbrano)}.</span></>
          : stanje === 'ni' ? <><strong>Ni več mogoče</strong><span>{najvec > 5 ? `Najvišja ocena, ki jo še lahko dosežeš, je ${najvec}.` : 'Za pozitivno oceno zmanjka točk.'}</span></>
          : stanje === 'je' ? <><strong>Že doseženo</strong><span>Za oceno {cilj} imaš dovolj točk.</span></>
          : <><strong><Kolesca v={String(Math.ceil(potrebno - 1e-6))} /> %</strong><span>{kje}: toliko potrebuješ za oceno {cilj}.</span></>}
      </p>

      <div className="koliko-lestvica" role="group" aria-label="Želena ocena">
        <span>{ostane ? 'Želena ocena' : 'Tvoja ocena'}</span>
        {MEJE.map(([g, m]) => (
          <button key={g} style={{ left: `${m}%` }} aria-pressed={g === (ostane ? cilj : ocenaIz(zbrano))} disabled={treba(m) > 100} title={`Ocena ${g} od ${m} %`} onClick={() => { shrani({ cilj: g }); setPoskus(null) }}>
            <b>{g}</b><small>{procent(treba(m))}</small>
          </button>
        ))}
        <div className="koliko-crta">
          <i className="mogoce" style={{ transform: `translateX(${Math.min(100, zbrano)}%) scaleX(${Math.min(ostane, 100) / 100})` }} />
          {ostane > 0 && <i className="domneva" style={{ transform: `translateX(${Math.min(100, zbrano)}%) scaleX(${ostane * domneva / 10000})` }} />}
          <i className="zbrano" style={{ transform: `scaleX(${Math.min(100, zbrano) / 100})` }} />
          {ostane > 0 && <em style={{ transform: `translateX(${mejaCilja}%)` }} />}
        </div>
      </div>

      {ostane > 0 && (
        <label className="koliko-poskus">
          <span>Če preostalo pišeš <b>{domneva} %</b>, bo ocena <b>{ocenaIz(konec)}</b> <small>({zapis(konec)} %)</small></span>
          <input type="range" min={0} max={100} value={domneva} style={{ '--v': `${domneva}%` }} onChange={e => setPoskus(Number(e.target.value))} />
        </label>
      )}

      <div className="koliko-deli">
        <div aria-hidden="true"><span>Iz česa je ocena</span><span>Utež</span><span>Doseženo</span></div>
        {deli.map(d => {
          const o = odstotek(d.dosezeno)
          return (
            <div key={d.id}>
              <input value={d.ime} aria-label="Ime dela" placeholder="Ime" onChange={e => popravi(d.id, 'ime', e.target.value)} />
              <label><input inputMode="decimal" value={d.utez} aria-label={`Utež za ${d.ime}`} onChange={e => popravi(d.id, 'utez', e.target.value.replace(/[^\d.,]/g, ''))} />%</label>
              <input className="dosezeno" inputMode="text" value={d.dosezeno} aria-label={`Doseženo pri ${d.ime}`} aria-invalid={Number.isNaN(o)} title="Odstotki ali točke, na primer 68 ali 17/25"
                placeholder={stanje === 'gre' || stanje === 'tezko' ? `vsaj ${Math.ceil(potrebno - 1e-6)}` : '17/25'} onChange={e => popravi(d.id, 'dosezeno', e.target.value)} data-ocena={o === null || Number.isNaN(o) ? undefined : o >= 50 ? 'da' : 'ne'} />
              <button title={`Odstrani: ${d.ime}`} aria-label={`Odstrani: ${d.ime}`} onClick={() => shrani({ deli: deli.filter(k => k.id !== d.id) })}><i className="ti ti-x" /></button>
            </div>
          )
        })}
      </div>

      <div className="koliko-dno">
        <button className="povezava" onClick={() => shrani({ deli: [...deli, { id: novId(), ime: '', utez: Math.max(0, 100 - vsota) || 10, dosezeno: '' }] })}><i className="ti ti-plus" /> Dodaj del</button>
        {vsota > 0 && Math.abs(vsota - 100) > 0.05 && (
          <button className="povezava opozori" onClick={() => shrani({ deli: deli.map(d => ({ ...d, utez: Math.round((stevilo(d.utez) || 0) / vsota * 1000) / 10 })) })}>Uteži so {zapis(vsota)} %, razporedi na 100</button>
        )}
        {stanje === 'konec' && vsota > 0 && <button className="gumb gumb-primarni" disabled={zapisano === `${kljuc}${zbrano}`} onClick={() => { zapisi(ocenaIz(zbrano)); setZapisano(`${kljuc}${zbrano}`) }}>{zapisano === `${kljuc}${zbrano}` ? 'Zapisano med ocene' : `Zapiši oceno ${ocenaIz(zbrano)}`}</button>}
      </div>
    </div>
  )
}
