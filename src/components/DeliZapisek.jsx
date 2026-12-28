// © 2026 Domen Arnuš. Vse pravice pridržane.
import { useState, useEffect } from 'react'
import { deliZapisek } from '../api.js'
import { prikaziObvestilo } from '../toast.js'

export default function DeliZapisek({ zapisek, onSprememba, onZapri }) {
  const [caka, setCaka] = useState(false)
  const lokalen = zapisek._lokalno
  const povezava = zapisek.deljenje && `${location.origin}/z/${zapisek.deljenje}`

  useEffect(() => {
    const h = e => { if (e.key === 'Escape') onZapri() }
    window.addEventListener('keydown', h)
    return () => window.removeEventListener('keydown', h)
  }, [onZapri])

  async function kopiraj(p) {
    try { await navigator.clipboard.writeText(p); prikaziObvestilo('Povezava je kopirana', 'uspeh') }
    catch { prikaziObvestilo('Povezavo označi in kopiraj ročno', 'info') }
  }
  async function nastavi(vklopi) {
    setCaka(true)
    try {
      const zeton = await deliZapisek(zapisek._id, vklopi)
      onSprememba(zeton || undefined)
      if (zeton) await kopiraj(`${location.origin}/z/${zeton}`)
      else prikaziObvestilo('Povezava ne deluje več', 'info')
    } catch { prikaziObvestilo('Ni povezave s strežnikom, poskusi znova', 'napaka') }
    setCaka(false)
  }

  return (
    <div className="modal-ozadje" onClick={e => e.target === e.currentTarget && onZapri()}>
      <div className="modal deli" role="dialog" aria-modal="true" aria-label="Deli zapisek">
        <h2 className="modal-naslov">Deli zapisek</h2>
        {lokalen ? <p>Zapisek je shranjen samo v tej napravi. Ko bo povezava s strežnikom, ga lahko deliš.</p> : povezava ? (
          <>
            <p>Kdor ima povezavo, lahko prebere <b>{zapisek.naslov}</b>. Spremembe vidi sproti, urejati ne more.</p>
            <div className="deli-povezava">
              <input readOnly value={povezava} aria-label="Povezava" onFocus={e => e.target.select()} />
              <button className="gumb gumb-primarni" onClick={() => kopiraj(povezava)}>Kopiraj</button>
            </div>
            <div className="deli-dno">
              <button className="gumb gumb-nevarno" disabled={caka} onClick={() => nastavi(false)}>Prenehaj deliti</button>
              <a className="gumb gumb-sekundarni" href={povezava} target="_blank" rel="noreferrer">Odpri</a>
            </div>
          </>
        ) : (
          <>
            <p>Naredi povezavo za sošolca. Zapisek <b>{zapisek.naslov}</b> lahko prebere brez prijave, urejati ga ne more.</p>
            <div className="deli-dno">
              <button className="gumb gumb-sekundarni" onClick={onZapri}>Prekliči</button>
              <button className="gumb gumb-primarni" disabled={caka} onClick={() => nastavi(true)}>{caka ? 'Pripravljam' : 'Naredi povezavo'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
