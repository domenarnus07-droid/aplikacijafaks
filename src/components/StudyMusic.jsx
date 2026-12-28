// © 2026 Domen Arnuš. Vse pravice pridržane.
import Ikona from './Ikona.jsx'
import { useState, useRef, useEffect } from 'react'
import { prikaziObvestilo } from '../toast.js'

// Posnetki so izračunani (skripte/zvoki.py) in krožni: 38 s, na obeh straneh še 0,2 s iste zanke
const naslovi = import.meta.glob('../zvoki/*.mp3', { eager: true, query: '?url', import: 'default' })
const ZVOKI = [['dez', 'Dež', '🌧️'], ['kavarna', 'Kavarna', '☕'], ['knjiznica', 'Knjižnica', '📚'], ['ocean', 'Ocean', '🌊'], ['narava', 'Narava', '🌿']]
  .map(([id, ime, ikona]) => ({ id, ime, ikona, naslov: naslovi[`../zvoki/${id}.mp3`] }))
const ZANKA = 38, ZACETEK = .15

// Extract YouTube video ID from any standard URL form
function ytId(url) {
  if (!url) return null
  const m = (url || '').match(
    /(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/
  )
  return m ? m[1] : null
}

export default function StudyMusic() {
  const [odprt,        setOdprt]        = useState(false)
  const [glasnost,     setGlasnost]     = useState(50)
  const [aktivni,      setAktivni]      = useState(new Set())
  const [ytUrl,        setYtUrl]        = useState('')
  const [ytViden,      setYtViden]      = useState(null)   // confirmed video ID
  const [ytVnos,       setYtVnos]       = useState(false)

  const [nalaga,       setNalaga]       = useState(new Set())

  const ctxRef    = useRef(null)
  const gainRef   = useRef(null)          // skupna glasnost
  const nodesRef  = useRef({})            // id → { src, g }
  const zeljeni   = useRef(new Set())     // kar mora igrati, tudi če se posnetek še nalaga
  const posnetki  = useRef({})            // id → AudioBuffer
  const glasRef   = useRef(glasnost)

  useEffect(() => { glasRef.current = glasnost }, [glasnost])

  // Mutual exclusion with other FABs
  useEffect(() => {
    const h = e => { if (e.detail !== 'glasba') setOdprt(false) }
    window.addEventListener('studyos:fab-odprt', h)
    return () => window.removeEventListener('studyos:fab-odprt', h)
  }, [])

  // Cleanup on unmount
  useEffect(() => {
    return () => stopAll()
  }, [])

  // ── Predvajanje ──────────────────────────────────────────────────────────────

  const jakost = v => (v / 100) ** 1.6 * 2.6   // uho sliši logaritemsko

  function getCtx() {
    if (!ctxRef.current || ctxRef.current.state === 'closed') {
      const ctx  = new (window.AudioContext || window.webkitAudioContext)()
      const gain = ctx.createGain(), meja = ctx.createDynamicsCompressor()   // več zvokov hkrati ne popači
      meja.threshold.value = -8; meja.ratio.value = 12
      gain.gain.value = jakost(glasRef.current)
      gain.connect(meja).connect(ctx.destination)
      ctxRef.current  = ctx
      gainRef.current = gain
    }
    return ctxRef.current
  }

  const oznaci = (nastavi, id, da) => nastavi(s => { const n = new Set(s); da ? n.add(id) : n.delete(id); return n })

  async function startSound({ id, ime, naslov }) {
    const ctx = getCtx()
    zeljeni.current.add(id)
    oznaci(setAktivni, id, true)
    ctx.resume()
    try {
      if (!posnetki.current[id]) {
        oznaci(setNalaga, id, true)
        const r = await fetch(naslov)
        if (!r.ok) throw new Error(r.status)
        posnetki.current[id] = await ctx.decodeAudioData(await r.arrayBuffer())
      }
      if (!zeljeni.current.has(id) || nodesRef.current[id] || ctx !== ctxRef.current) return
      const src = ctx.createBufferSource(), g = ctx.createGain()
      src.buffer = posnetki.current[id]
      src.loop = true; src.loopStart = ZACETEK; src.loopEnd = ZACETEK + ZANKA
      g.gain.setValueAtTime(0, ctx.currentTime)
      g.gain.linearRampToValueAtTime(1, ctx.currentTime + 1.2)
      src.connect(g).connect(gainRef.current)
      src.start(0, ZACETEK + Math.random() * ZANKA)
      nodesRef.current[id] = { src, g }
    } catch {
      zeljeni.current.delete(id)
      oznaci(setAktivni, id, false)
      prikaziObvestilo(`Zvoka ${ime} ni bilo mogoče naložiti`, 'napaka')
    } finally { oznaci(setNalaga, id, false) }
  }

  function stopSound(id) {
    zeljeni.current.delete(id)
    oznaci(setAktivni, id, false)
    const e = nodesRef.current[id], ctx = ctxRef.current
    if (!e) return
    delete nodesRef.current[id]
    e.g.gain.cancelScheduledValues(ctx.currentTime)
    e.g.gain.setTargetAtTime(0, ctx.currentTime, .12)
    e.src.stop(ctx.currentTime + .7)
  }

  function stopAll() {
    zeljeni.current.clear()
    nodesRef.current = {}
    try { ctxRef.current?.close() } catch {}
    ctxRef.current = gainRef.current = null
  }

  const toggle = zvok => aktivni.has(zvok.id) ? stopSound(zvok.id) : startSound(zvok)

  useEffect(() => {
    if (gainRef.current) gainRef.current.gain.setTargetAtTime(jakost(glasnost), ctxRef.current.currentTime, 0.05)
  }, [glasnost])

  // ── YouTube helpers ──────────────────────────────────────────────────────────

  function potrdiYt() {
    const id = ytId(ytUrl.trim())
    if (id) { setYtViden(id); setYtVnos(false) }
  }

  function odstraniYt() { setYtViden(null); setYtUrl(''); setYtVnos(false) }

  // ── FAB logic ────────────────────────────────────────────────────────────────

  const karksoIgra = aktivni.size > 0 || !!ytViden

  useEffect(() => {
    window.dispatchEvent(new CustomEvent('studyos:glasba-stanje', { detail: karksoIgra }))
  }, [karksoIgra])
  useEffect(() => {
    window.addEventListener('studyos:odpri-glasba', odpriPanel)
    return () => window.removeEventListener('studyos:odpri-glasba', odpriPanel)
  })

  function odpriPanel() {
    const nov = !odprt
    if (nov) window.dispatchEvent(new CustomEvent('studyos:fab-odprt', { detail: 'glasba' }))
    setOdprt(nov)
  }

  // ── Render ───────────────────────────────────────────────────────────────────

  return (
    <>
      {odprt && (
        <div className="music-panel" style={{ width: 280 }}>

          {/* Naslov + zapri */}
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
            <span style={{ fontWeight: 700, fontSize: '0.9rem' }}><Ikona e="🎵" /> Glasba za učenje</span>
            <button className="gumb-ikona" style={{ width: 24, height: 24 }} onClick={() => setOdprt(false)}>
              <i className="ti ti-x" style={{ fontSize: '0.75rem' }} />
            </button>
          </div>

          {/* Glasnost */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 }}>
              <i className="ti ti-volume" style={{ color: 'var(--besedilo3)', fontSize: '0.8rem' }} />
              <span style={{ fontSize: '0.72rem', color: 'var(--besedilo3)' }}>Glasnost: {glasnost}%</span>
            </div>
            <input
              type="range" min={0} max={100} value={glasnost}
              onChange={e => setGlasnost(Number(e.target.value))}
              style={{ width: '100%', accentColor: '#0891b2' }}
            />
          </div>

          {/* Ambient zvoki */}
          <div className="zvok-naslov">
            Ambientni zvoki
          </div>
          <div style={{ display: 'flex', flexDirection: 'column', gap: 5, marginBottom: 12 }}>
            {ZVOKI.map(z => (
              <button
                key={z.id}
                className={`music-zvok-gumb ${aktivni.has(z.id) ? 'aktiven' : ''}`}
                aria-pressed={aktivni.has(z.id)}
                onClick={() => toggle(z)}
              >
                <span><Ikona e={z.ikona} /></span>
                <span style={{ flex: 1 }}>{z.ime}</span>
                {aktivni.has(z.id) && (
                  <span className={`zvok-valovi${nalaga.has(z.id) ? ' nalaga' : ''}`} aria-label={nalaga.has(z.id) ? 'Nalaga' : 'Igra'}><i /><i /><i /><i /></span>
                )}
              </button>
            ))}
          </div>

          {aktivni.size > 0 && (
            <button
              className="gumb gumb-sekundarni"
              style={{ width: '100%', fontSize: '0.78rem', padding: '6px', marginBottom: 12 }}
              onClick={() => aktivni.forEach(stopSound)}
            >
              <i className="ti ti-player-stop" /> Ustavi vse zvoke
            </button>
          )}

          {/* Separator */}
          <div style={{ borderTop: '1px solid var(--rob)', margin: '4px 0 12px' }} />

          {/* YouTube */}
          <div className="zvok-naslov">
            Video z YouTuba
          </div>

          {ytViden ? (
            <div>
              <div style={{ borderRadius: 10, overflow: 'hidden', border: '1.5px solid var(--rob)', marginBottom: 8 }}>
                <iframe
                  width="100%" height="158"
                  src={`https://www.youtube-nocookie.com/embed/${ytViden}?autoplay=1&rel=0&modestbranding=1`}
                  title="YouTube player"
                  frameBorder="0"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  style={{ display: 'block' }}
                />
              </div>
              <button className="gumb gumb-sekundarni" style={{ width: '100%', fontSize: '0.78rem', padding: '6px' }} onClick={odstraniYt}>
                <i className="ti ti-x" /> Odstrani video
              </button>
            </div>
          ) : ytVnos ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <input
                className="vhod"
                style={{ fontSize: '0.78rem', padding: '7px 10px' }}
                placeholder="Prilepi YouTube URL…"
                value={ytUrl}
                onChange={e => setYtUrl(e.target.value)}
                onKeyDown={e => e.key === 'Enter' && potrdiYt()}
                autoFocus
              />
              <div style={{ display: 'flex', gap: 6 }}>
                <button className="gumb gumb-primarni" style={{ flex: 1, fontSize: '0.78rem', padding: '6px' }} onClick={potrdiYt}>
                  <i className="ti ti-player-play" /> Predvajaj
                </button>
                <button className="gumb gumb-sekundarni" style={{ padding: '6px 10px' }} onClick={() => setYtVnos(false)}>
                  <i className="ti ti-x" />
                </button>
              </div>
            </div>
          ) : (
            <button
              className="gumb gumb-sekundarni"
              style={{ width: '100%', fontSize: '0.78rem', padding: '7px' }}
              onClick={() => setYtVnos(true)}
            >
              <i className="ti ti-brand-youtube" style={{ color: '#ff0000' }} /> Dodaj YouTube video
            </button>
          )}

        </div>
      )}
    </>
  )
}
