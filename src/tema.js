// © 2026 Domen Arnuš. Vse pravice pridržane.
// Menjava teme: svetloba se stisne v gumb, na katerega klikneš, ali pa iz njega zasije čez vso stran.
import { flushSync } from 'react-dom'

function krog(x, y, smer, zamenjaj) {
  const koren = document.documentElement
  if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) { zamenjaj(); return }
  const r = Math.ceil(Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y)))
  koren.style.setProperty('--tema-x', `${x}px`)
  koren.style.setProperty('--tema-y', `${y}px`)
  koren.style.setProperty('--tema-r', `${r}px`)
  koren.dataset.tema = smer
  const prehod = document.startViewTransition(zamenjaj)
  prehod.finished.finally(() => { delete koren.dataset.tema })
}

export function menjajTemo(temno, uveljavi) {
  const e = window.event, okvir = e?.target?.closest?.('button')?.getBoundingClientRect()
  krog(
    e?.clientX || (okvir ? okvir.left + okvir.width / 2 : innerWidth - 90),
    e?.clientY || (okvir ? okvir.top + okvir.height / 2 : 32),
    temno ? 'zahod' : 'vzhod',
    () => { flushSync(uveljavi); document.body.classList.toggle('temno', temno) },
  )
}

// Po prijavi se aplikacija odpre iz gumba, ki je pravkar postal kljukica
export function odpriIzGumba(uveljavi) {
  const o = document.querySelector('.prijava-gumb')?.getBoundingClientRect()
  krog(o ? o.left + o.width / 2 : innerWidth / 2, o ? o.top + o.height / 2 : innerHeight / 2, 'vzhod', () => flushSync(uveljavi))
}
