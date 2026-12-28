// © 2026 Domen Arnuš. Vse pravice pridržane.
// Učna kartica na kupu: obrne se kot prava, potem jo vržeš desno (znam) ali levo (ne znam).
import { forwardRef, useEffect, useImperativeHandle, useRef } from 'react'
import { mirno } from '../animacije.jsx'

const VZMET = 'cubic-bezier(.3,1.45,.5,1)'

export default forwardRef(function Karta3D({ kljuc, spredaj, zadaj, obrnjeno, onObrni, onVrzi, zadnja, desno = 'Znam', levo = 'Ne znam' }, ref) {
  const karta = useRef(null), miza = useRef(null), prvic = useRef(true)
  const zdaj = useRef(null)
  zdaj.current = { obrnjeno, onVrzi, onObrni }

  // Ob obratu se kartica dvigne z mize
  useEffect(() => {
    if (prvic.current) { prvic.current = false; return }
    if (!mirno()) karta.current?.animate([{ scale: 1 }, { scale: 1.07, offset: .45 }, { scale: 1 }], { duration: 560, easing: 'ease-in-out' })
  }, [obrnjeno])
  useEffect(() => { prvic.current = true; const t = setTimeout(() => { prvic.current = false }); return () => clearTimeout(t) }, [kljuc])

  const postavi = (el, x, y) => {
    el.style.transform = `translate(${x}px, ${y}px) rotate(${x * .035}deg)`
    el.querySelector('.karta-da').style.opacity = Math.max(0, Math.min(1, (x - 20) / 90))
    el.querySelector('.karta-ne').style.opacity = Math.max(0, Math.min(1, (-x - 20) / 90))
  }

  // Dvojnik odleti čez rob, prava kartica je med tem že naslednja
  function vrzi(smer, vx = 0) {
    const el = karta.current
    if (!el || !miza.current) return
    if (!mirno()) {
      const o = miza.current.getBoundingClientRect(), nebo = document.createElement('div'), dvojnik = el.cloneNode(true)
      nebo.className = 'karta-let'
      nebo.setAttribute('aria-hidden', 'true')
      Object.assign(dvojnik.style, { position: 'absolute', left: `${o.left}px`, top: `${o.top}px`, width: `${o.width}px`, height: `${o.height}px`, margin: 0 })
      dvojnik.classList.add('leti')
      dvojnik.querySelector(smer > 0 ? '.karta-da' : '.karta-ne').style.opacity = 1
      nebo.append(dvojnik)
      document.body.append(nebo)
      const od = getComputedStyle(el).transform, m = new DOMMatrix(od === 'none' ? '' : od)
      const pot = smer > 0 ? innerWidth - o.left + 80 : -(o.right + 80), T = Math.max(300, 520 - Math.abs(vx) * 90)
      dvojnik.animate([{ transform: od === 'none' ? 'none' : od }, { transform: `translate(${pot}px, ${m.m42 - 50}px) rotate(${smer * 26}deg)` }], { duration: T, easing: 'cubic-bezier(.35,.1,.7,.9)', fill: 'both' }).finished.finally(() => nebo.remove())
    }
    postavi(el, 0, 0); el.style.transform = ''
    zdaj.current.onVrzi(smer)
  }
  useImperativeHandle(ref, () => ({ vrzi }))

  function prime(e) {
    if (e.button || e.target.closest('a')) return
    const el = e.currentTarget
    const m = new DOMMatrix(getComputedStyle(el).transform)
    const x0 = e.clientX - m.m41, y0 = e.clientY - m.m42
    let x = m.m41, y = m.m42, zx = e.clientX, zt = e.timeStamp, vx = 0, vlece = false
    el.getAnimations().forEach(a => a.effect?.getKeyframes?.()[0]?.transform && a.cancel())
    const ob = p => {
      if (p.pointerId !== e.pointerId) return
      if (!vlece) { if (Math.hypot(p.clientX - e.clientX, p.clientY - e.clientY) < 6) return; vlece = true; el.setPointerCapture(e.pointerId); el.classList.add('prijeta') }
      x = p.clientX - x0; y = (p.clientY - y0) * .5
      if (!zdaj.current.obrnjeno) { x *= .22; y *= .22 }   // najprej odgovor, potem met
      const dt = p.timeStamp - zt
      if (dt > 8) { vx = .6 * (p.clientX - zx) / dt + .4 * vx; zx = p.clientX; zt = p.timeStamp }
      postavi(el, x, y)
    }
    const konec = p => {
      if (p.pointerId !== e.pointerId) return
      el.removeEventListener('pointermove', ob); el.removeEventListener('pointerup', konec); el.removeEventListener('pointercancel', konec)
      el.classList.remove('prijeta')
      if (!vlece) return
      const stop = k => { k.stopPropagation(); k.preventDefault() }
      el.addEventListener('click', stop, { capture: true, once: true }); setTimeout(() => el.removeEventListener('click', stop, true), 60)
      if (p.timeStamp - zt > 90) vx = 0
      const smer = Math.sign(x)
      if (p.type === 'pointerup' && zdaj.current.obrnjeno && (Math.abs(x) > 120 || (Math.abs(vx) > .55 && Math.sign(vx) === smer))) return vrzi(smer, vx)
      const od = el.style.transform
      postavi(el, 0, 0); el.style.transform = ''
      if (!mirno()) el.animate([{ transform: od }, { transform: 'none' }], { duration: 420, easing: VZMET })
    }
    el.addEventListener('pointermove', ob); el.addEventListener('pointerup', konec); el.addEventListener('pointercancel', konec)
  }

  return (
    <div className="karta-miza" ref={miza}>
      {!zadnja && <><i className="karta-kup" /><i className="karta-kup dva" /></>}
      <div key={kljuc} ref={karta} className={`karta ${obrnjeno ? 'obrnjena' : ''}`} onPointerDown={prime} onClick={() => onObrni()}>
        <div className="karta-obrat">
          <div className="karta-stran">{spredaj}</div>
          <div className="karta-stran zadaj">{zadaj}</div>
        </div>
        <span className="karta-da" aria-hidden="true">{desno}</span>
        <span className="karta-ne" aria-hidden="true">{levo}</span>
      </div>
    </div>
  )
})
