// © 2026 Domen Arnuš. Vse pravice pridržane.
// Vstop: diplomska kapa poleti v zrak, pristane kot logotip in odide na svoje mesto v glavi.
import { useState, useEffect } from 'react'
import { mirno } from '../animacije.jsx'

export default function SplashScreen({ onDone, vGlavo }) {
  const [faza, setFaza] = useState(mirno() ? 'pristane' : 'met')

  useEffect(() => {
    const t = mirno() ? [setTimeout(onDone, 350)] : [
      setTimeout(() => setFaza('pristane'), 1050),
      setTimeout(() => setFaza('odide'), 1560),
      setTimeout(onDone, 1930),
    ]
    return () => t.forEach(clearTimeout)
  }, [onDone])

  return (
    <div className="splash" data-faza={faza} data-glava={vGlavo || undefined} onClick={onDone}>
      <div className="splash-logo">
        <span className="splash-ploscica"><i className="ti ti-school" /></span>
        <b><span>StudyOS</span></b>
      </div>
      <div className="kapa-met" aria-hidden="true"><div className="kapa">
        {[0, 1, 2, 3, 4, 5, 6, 7].map(i => <i key={i} className="kapa-obod" style={{ transform: `rotateY(${i * 45}deg) translateZ(33px)`, '--svet': [1, .85, .7, .6, .6, .7, .85, 1][i] }} />)}
        <i className="kapa-deska spodaj" /><i className="kapa-deska" />
        {[0, 1, 2, 3].map(i => <i key={i} className="kapa-rob" style={{ transform: `rotateY(${i * 90}deg) translateZ(62px)` }} />)}
        <i className="kapa-gumb" /><i className="kapa-vrvica" /><i className="kapa-cof" />
      </div></div>
      <footer className="noga">© {new Date().getFullYear()} Domen Arnuš. Vse pravice pridržane.</footer>
    </div>
  )
}
