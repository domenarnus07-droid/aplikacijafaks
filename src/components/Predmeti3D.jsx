// © 2026 Domen Arnuš. Vse pravice pridržane.
// Svinčnik, ravnilo in šestilo lebdijo v pasu, gledajo za miško in se ob menjavi strani zavrtijo.
import { useEffect, useRef } from 'react'
import { mirno } from '../animacije.jsx'

const Kvader = ({ s, v, g, cls = '', ...p }) => (
  <span className={`kvader ${cls}`} style={{ '--s': `${s}px`, '--v': `${v}px`, '--g': `${g}px`, ...p.style }}><i /><i /><i /><i /><i /><i /></span>
)
const SEST = [0, 1, 2, 3, 4, 5]
const NAKLON = [[-16, -24, -24], [-26, 26, 12], [-8, -30, 6]]

export default function Predmeti3D({ stran }) {
  const okvir = useRef(null)

  // Mesto med naslovom in orodji; kjer ga ni dovolj, se umaknejo
  useEffect(() => {
    const el = okvir.current
    const postavi = () => {
      const vrsta = document.querySelector('.glavna-vsebina > .stran-animacija :is(.danes-naslov, .postavitev-naslov)')
      const od = vrsta?.querySelector('.skica')?.getBoundingClientRect(), v = vrsta?.getBoundingClientRect()
      const desno = vrsta?.querySelector('.postavitev-orodja, :scope > p')?.getBoundingClientRect().left ?? v?.right
      const prostor = od ? desno - od.right : 0
      if (innerWidth < 1100 || !od?.width || prostor < 330) { el.dataset.skrit = ''; return }
      const o = el.offsetParent.getBoundingClientRect()
      el.style.left = `${od.right + Math.min(prostor, 560) / 2 - 145 - o.left}px`
      el.style.top = `${v.top + v.height / 2 - 36 - o.top}px`
      delete el.dataset.skrit
    }
    const t = [30, 260, 900].map(ms => setTimeout(postavi, ms))
    addEventListener('resize', postavi)
    const teko = mirno() ? [] : [...el.querySelectorAll('.p3-vrt')].map((p, i) => p.animate([{ transform: 'rotate3d(.25,1,.15,0deg) scale(1)' }, { transform: 'rotate3d(.25,1,.15,190deg) scale(1.22)', offset: .5 }, { transform: 'rotate3d(.25,1,.15,360deg) scale(1)' }], { duration: 1000, delay: 60 + i * 110, easing: 'cubic-bezier(.4,.05,.2,1)' }))
    return () => { t.forEach(clearTimeout); removeEventListener('resize', postavi); teko.forEach(a => a.cancel()) }
  }, [stran])

  useEffect(() => {
    if (mirno() || !matchMedia('(hover: hover)').matches) return
    const obrati = [...okvir.current.querySelectorAll('.p3-obrat')]
    let cx = 0, cy = 0, x = 0, y = 0, f = 0
    const korak = () => {
      x += (cx - x) * .09; y += (cy - y) * .09
      obrati.forEach((o, i) => { const [a, b, c] = NAKLON[i]; o.style.transform = `rotateX(${a - y * 46}deg) rotateY(${b + x * 62}deg) rotateZ(${c}deg)` })
      f = Math.abs(cx - x) + Math.abs(cy - y) > .002 ? requestAnimationFrame(korak) : 0
    }
    const h = e => {
      if ('skrit' in okvir.current.dataset) return
      cx = (e.clientX / innerWidth - .42) * 2; cy = Math.min(1, e.clientY / innerHeight * 1.6 - .2); f ||= requestAnimationFrame(korak)
    }
    addEventListener('pointermove', h, { passive: true })
    return () => { removeEventListener('pointermove', h); cancelAnimationFrame(f) }
  }, [])

  const obrat = i => ({ transform: `rotateX(${NAKLON[i][0]}deg) rotateY(${NAKLON[i][1]}deg) rotateZ(${NAKLON[i][2]}deg)` })
  return (
    <div className="predmeti3d" ref={okvir} data-skrit="" aria-hidden="true">
      <div className="p3"><div className="p3-vrt"><div className="p3-obrat p3-svincnik" style={obrat(0)}>
        {SEST.map(i => <i key={i} className="stranica" style={{ transform: `rotateX(${i * 60}deg) translateZ(7px)`, '--svet': [1.12, .82, .7, .62, .8, 1][i] }} />)}
        {SEST.map(i => <i key={`k${i}`} className="konica" style={{ transform: `rotateX(${i * 60}deg) translateZ(7px) rotateY(19.3deg)`, '--svet': [1.08, .86, .74, .68, .84, 1][i] }} />)}
        <i className="radirka" />
      </div></div></div>
      <div className="p3"><div className="p3-vrt"><div className="p3-obrat" style={obrat(1)}><Kvader s={104} v={25} g={4} cls="ravnilo" /></div></div></div>
      <div className="p3"><div className="p3-vrt"><div className="p3-obrat p3-sestilo" style={obrat(2)}>
        <span style={{ transform: 'rotateZ(17deg)' }}><Kvader s={5} v={56} g={5} cls="krak" /><i className="igla" /></span>
        <span style={{ transform: 'rotateZ(-17deg)' }}><Kvader s={5} v={56} g={5} cls="krak" /><i className="igla mina" /></span>
        <Kvader s={13} v={13} g={9} cls="zglob" /><Kvader s={4} v={13} g={4} cls="drzaj" />
      </div></div></div>
    </div>
  )
}
