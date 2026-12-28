// © 2026 Domen Arnuš. Vse pravice pridržane.
// Menjava teme: svetloba se stisne v gumb, na katerega klikneš, ali pa iz njega zasije čez vso stran.
import { flushSync } from 'react-dom'

export function menjajTemo(temno, uveljavi) {
  const koren = document.documentElement
  const zamenjaj = () => { flushSync(uveljavi); document.body.classList.toggle('temno', temno) }
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { zamenjaj(); return }

  const e = window.event, okvir = e?.target?.closest?.('button')?.getBoundingClientRect()
  const x = e?.clientX || (okvir ? okvir.left + okvir.width / 2 : innerWidth - 90)
  const y = e?.clientY || (okvir ? okvir.top + okvir.height / 2 : 32)
  const r = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)))
  koren.style.setProperty('--tema-x', `${x}px`)
  koren.style.setProperty('--tema-y', `${y}px`)
  koren.style.setProperty('--tema-r', `${r}px`)
  koren.dataset.tema = temno ? 'zahod' : 'vzhod'
  const prehod = document.startViewTransition(zamenjaj)
  prehod.finished.finally(() => { if (koren.dataset.tema) delete koren.dataset.tema })
}
