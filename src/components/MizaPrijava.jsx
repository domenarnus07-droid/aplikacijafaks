// © 2026 Domen Arnuš. Vse pravice pridržane.
// Živa miza ob prijavi: svinčnik riše v zvezek, urnik se polni, naloge se kljukajo.
// Kar vpišeš v obrazec, se vidi na mizi: ime na zvezku, znaki gesla kot ure na urniku.
import { useEffect, useRef } from 'react'

const BARVE = ['#2563EB', '#22C55E', '#F59E0B', '#EF4444', '#8B5CF6']
// dan, začetek, trajanje, barva; prve štiri so na urniku že na začetku, ostale prinese geslo
const URE = [[0, 0, 2, 0], [1, 1, 1, 2], [2, 0, 1, 3], [3, 2, 2, 1], [4, 0, 2, 4], [1, 3, 2, 0], [2, 2, 1, 1], [0, 3, 1, 3], [4, 3, 1, 2], [2, 4, 1, 0], [3, 0, 1, 4], [0, 5, 1, 1], [4, 5, 1, 3], [1, 0, 1, 1]]
const NALOGE = ['oddaj poročilo', 'ponovi odvode', 'pokliči Tino']

const krivulja = (f, od = 0, doo = 230, k = 4) => { let d = ''; for (let x = od; x <= doo; x += k) d += `${d ? 'L' : 'M'}${(34 + x).toFixed(1)} ${f(x).toFixed(1)}`; return d }
const OSI = ['M34 236 L276 236', 'M34 252 L34 92']
const STRANI = {
  prijava: [
    { naslov: 'Odvodi in integrali', crte: [...OSI.map(d => ({ d })), { d: krivulja(x => 164 - 52 * Math.sin(x / 36.6)), b: '#2563EB', s: 3.4 }, { d: krivulja(x => 164 - 52 * Math.cos(x / 36.6)), b: '#EF4444', s: 2.6 }, { d: 'M66 300 q8 -16 14 0 t14 0 t14 0 M124 294 l16 0 M124 301 l16 0 M156 306 q10 -30 18 -14 q6 14 -8 14 M186 306 l0 -22 M186 292 q12 -8 14 14' }] },
    { naslov: 'Poševni met', crte: [...OSI.map(d => ({ d })), { d: krivulja(x => 236 - 1.86 * x + 0.0086 * x * x, 0, 214), b: '#22C55E', s: 3.4 }, { d: 'M34 236 L84 154 M84 154 l-3 13 M84 154 l-12 6', b: '#EF4444', s: 3 }, { d: 'M58 236 q2 -16 -9 -23' }, { d: 'M142 138 l0 98', c: 1 }] },
    { naslov: 'Ploščina', crte: [...OSI.map(d => ({ d })), { d: krivulja(x => 214 - 0.0021 * x * x, 0, 226), b: '#8B5CF6', s: 3.4 }, { d: [70, 86, 102, 118, 134, 150, 166, 182, 198, 214].map(x => { const y = 214 - 0.0021 * (x - 34) ** 2; return `M${x} 235 L${x + 9} ${y + 3}` }).join(' '), b: '#F59E0B' }] },
  ],
  registracija: [
    { naslov: 'Prvi dan', crte: [{ d: 'M60 236 l0 -78 l78 -40 l78 40 l0 78 z M44 166 l94 -50 l94 50', b: '#2563EB', s: 3 }, { d: 'M122 236 l0 -44 q16 -12 32 0 l0 44' }, { d: 'M78 178 l24 0 l0 22 l-24 0 z M174 178 l24 0 l0 22 l-24 0 z', b: '#F59E0B' }, { d: 'M138 116 l0 -34 l26 9 l-26 9', b: '#EF4444', s: 3 }, { d: 'M24 236 q30 -5 60 0 t60 0 t60 0 t54 0', b: '#22C55E', s: 3 }] },
  ],
}

export default function MizaPrijava({ nacin, ime, znakov, stanje }) {
  const oder = useRef(null), zvezek = useRef(null), risba = useRef(null), svincnik = useRef(null), naslov = useRef(null), vpis = useRef(null)
  const miruj = useRef(matchMedia('(prefers-reduced-motion: reduce)').matches)

  // Svinčnik nariše stran, malo počaka, obrne list in začne naslednjo
  useEffect(() => {
    let ziv = true, okvir = 0
    const cakaj = ms => new Promise(r => setTimeout(r, ms))
    const konica = (x, y, dvig = 0) => { if (svincnik.current) svincnik.current.style.transform = `translate3d(${x}px, ${y}px, ${26 + dvig * 40}px) rotate(${-4 + Math.sin(x / 9) * 3}deg)` }
    const teci = (ms, korak) => new Promise(r => { const t0 = performance.now(); const f = t => { if (!ziv) return r(); const k = Math.min(1, Math.max(0, (t - t0) / ms)); korak(k); k < 1 ? (okvir = requestAnimationFrame(f)) : r() }; okvir = requestAnimationFrame(f) })

    async function stran(s, prva) {
      const svg = risba.current, h = naslov.current
      if (!prva) {
        zvezek.current.classList.add('obraca'); await cakaj(380)
        if (!ziv) return
      }
      svg.replaceChildren(); h.textContent = s.naslov; h.style.clipPath = 'inset(-10px 100% -10px 0)'
      const poti = s.crte.map(c => {
        const p = document.createElementNS('http://www.w3.org/2000/svg', 'path')
        p.setAttribute('d', c.d); p.setAttribute('stroke', c.b || '#33415F'); p.setAttribute('stroke-width', c.s || 2)
        svg.append(p)
        const n = p.getTotalLength(); p.style.strokeDasharray = n; p.style.strokeDashoffset = n
        return [p, n]
      })
      if (!prva) { await cakaj(340); zvezek.current?.classList.remove('obraca') }
      if (miruj.current) { h.style.clipPath = ''; poti.forEach(([p]) => { p.style.strokeDashoffset = 0 }); return }
      const sirina = h.offsetWidth
      await teci(850, k => { h.style.clipPath = `inset(-10px ${100 - k * 100}% -10px 0)`; konica(30 + sirina * k, 60 + Math.sin(k * 38) * 5) })
      h.style.clipPath = ''
      for (const [p, n] of poti) {
        if (!ziv) return
        const zac = p.getPointAtLength(0), m = svincnik.current?.style.transform.match(/[-\d.]+/g)?.slice(1, 3).map(Number) || [0, 0]
        await teci(150, k => konica(m[0] + (zac.x - m[0]) * k, m[1] + (zac.y - m[1]) * k, Math.sin(k * Math.PI)))
        await teci(Math.min(1500, 240 + n * 2.3), k => { const e = k < .5 ? 2 * k * k : 1 - (-2 * k + 2) ** 2 / 2, t = p.getPointAtLength(n * e); p.style.strokeDashoffset = n * (1 - e); konica(t.x, t.y) })
      }
      await teci(420, k => konica(240 + 46 * k, 270 + 60 * k, Math.sin(k * Math.PI)))
    }
    ;(async () => {
      const seznam = STRANI[nacin]
      await cakaj(miruj.current ? 0 : 500)
      for (let i = 0; ziv; i++) {
        await stran(seznam[i % seznam.length], i === 0 && !zvezek.current?.dataset.bil)
        if (zvezek.current) zvezek.current.dataset.bil = 1
        if (!ziv || miruj.current || seznam.length === 1) return
        await cakaj(2600)
        while (ziv && document.hidden) await cakaj(800)
      }
    })()
    return () => { ziv = false; cancelAnimationFrame(okvir) }
  }, [nacin])

  // Miza se rahlo nagne za miško
  useEffect(() => {
    if (miruj.current || !matchMedia('(hover: hover)').matches) return
    let f = 0, cx = 0, cy = 0, x = 0, y = 0
    const korak = () => {
      x += (cx - x) * .08; y += (cy - y) * .08
      oder.current?.style.setProperty('transform', `rotateX(${(20 - y * 7).toFixed(2)}deg) rotateY(${(-15 + x * 9).toFixed(2)}deg) rotateZ(4deg)`)
      f = Math.abs(cx - x) + Math.abs(cy - y) > .002 ? requestAnimationFrame(korak) : 0
    }
    const h = e => { cx = e.clientX / innerWidth * 2 - 1; cy = e.clientY / innerHeight * 2 - 1; if (!f) f = requestAnimationFrame(korak) }
    window.addEventListener('pointermove', h, { passive: true })
    return () => { window.removeEventListener('pointermove', h); cancelAnimationFrame(f) }
  }, [])

  const ur = Math.min(URE.length, 4 + znakov)
  return (
    <div className={`miza ${stanje}`} aria-hidden="true">
      <div className="miza-oder" ref={oder}>
        <div className="papir miza-urnik">
          <p>{['pon', 'tor', 'sre', 'čet', 'pet'].map(d => <span key={d}>{d}</span>)}</p>
          <div>{URE.slice(0, ur).map(([d, z, t, b], i) => <i key={i} style={{ '--b': BARVE[b], '--i': i < 4 ? i : 0, left: `${d * 20}%`, top: `${z / 6 * 100}%`, height: `${t / 6 * 100}%` }} />)}</div>
        </div>
        <div className="zvezek" ref={zvezek}>
          <div className="papir zvezek-spodaj" />
          <div className="papir zvezek-list">
            <h2 ref={naslov} />
            <svg ref={risba} viewBox="0 0 310 340" width="310" height="340" />
            <span className="zvezek-ime" ref={vpis}>{ime ? <>{[...ime].map((c, i) => <b key={i}>{c}</b>)}</> : <em>ime</em>}</span>
          </div>
          <div className="svincnik" ref={svincnik}>
            <svg width="40" height="190" viewBox="0 0 40 190"><path d="M20 0 L9 30 L31 30 Z" fill="#E9C9A0" /><path d="M20 0 L16.6 9.4 L23.4 9.4 Z" fill="#26324C" /><rect x="9" y="30" width="7.4" height="128" fill="#1D4ED8" /><rect x="16.4" y="30" width="7.4" height="128" fill="#3B82F6" /><rect x="23.8" y="30" width="7.2" height="128" fill="#1E40AF" /><rect x="9" y="158" width="22" height="12" fill="#C9D2E2" /><path d="M9 170 h22 v10 a8 8 0 0 1 -8 8 h-6 a8 8 0 0 1 -8 -8 z" fill="#F28B9B" /></svg>
          </div>
        </div>
        <div className="papir miza-naloge">
          {NALOGE.map((n, i) => <p key={n} style={{ '--i': i }}><svg viewBox="0 0 24 24"><rect x="3" y="3" width="17" height="17" rx="4" /><path d="M6 12 l5 5 l11 -15" pathLength="1" /></svg><span>{n}</span></p>)}
        </div>
        <div className="miza-ocena"><b>10</b><svg viewBox="0 0 100 80"><path d="M52 6 C16 2 2 26 8 48 C14 74 60 80 82 62 C102 44 92 10 44 10" pathLength="1" /></svg></div>
      </div>
    </div>
  )
}
