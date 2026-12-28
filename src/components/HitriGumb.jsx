// © 2026 Domen Arnuš. Vse pravice pridržane.
// En plavajoči gumb namesto treh: fokus, AI, glasba in hitra seja.
import { useState, useEffect, useRef } from 'react'

const sporoci = ime => window.dispatchEvent(new CustomEvent(ime))

export default function HitriGumb({ onHitraSeja }) {
  const [odprt, setOdprt] = useState(false)
  const [timer, setTimer] = useState(null)
  const [glasba, setGlasba] = useState(false)
  const okvir = useRef(null)

  useEffect(() => {
    const naTimer = e => setTimer(e.detail)
    const naGlasbo = e => setGlasba(!!e.detail)
    const zapri = e => { if (e.key ? e.key === 'Escape' : !okvir.current?.contains(e.target)) setOdprt(false) }
    window.addEventListener('studyos:timer-stanje', naTimer)
    window.addEventListener('studyos:glasba-stanje', naGlasbo)
    window.addEventListener('pointerdown', zapri)
    window.addEventListener('keydown', zapri)
    return () => {
      window.removeEventListener('studyos:timer-stanje', naTimer)
      window.removeEventListener('studyos:glasba-stanje', naGlasbo)
      window.removeEventListener('pointerdown', zapri)
      window.removeEventListener('keydown', zapri)
    }
  }, [])

  const moznosti = [
    { ime: 'Hitra seja', ikona: 'ti-bolt', klik: onHitraSeja },
    { ime: 'Fokus timer', ikona: 'ti-clock', stanje: timer?.cas, klik: () => sporoci('studyos:odpri-timer') },
    { ime: 'Glasba', ikona: 'ti-music', stanje: glasba && 'igra', klik: () => sporoci('studyos:odpri-glasba') },
    { ime: 'AI pomočnik', ikona: 'ti-sparkles', klik: () => sporoci('studyos:toggle-ai') },
  ]

  return (
    <div className={`hitri ${odprt ? 'odprt' : ''}`} ref={okvir}>
      <div className="hitri-meni" role="menu" inert={odprt ? undefined : ''}>
        {moznosti.map((m, i) => (
          <button key={m.ime} role="menuitem" style={{ '--i': i }} onClick={() => { setOdprt(false); m.klik() }}>
            <i className={`ti ${m.ikona}`} /><b>{m.ime}</b>{m.stanje && <span>{m.stanje}</span>}
          </button>
        ))}
      </div>
      <button
        className="hitri-gumb"
        style={timer ? { background: timer.barva } : undefined}
        aria-expanded={odprt}
        aria-label="Orodja za učenje"
        title="Orodja za učenje"
        onClick={() => {
          if (!odprt) window.dispatchEvent(new CustomEvent('studyos:fab-odprt', { detail: 'meni' }))
          setOdprt(!odprt)
        }}
      >
        {timer && !odprt ? <span className="hitri-cas">{timer.cas}</span> : <i className="ti ti-plus" />}
        {glasba && !odprt && <span className="hitri-pika" />}
      </button>
    </div>
  )
}
