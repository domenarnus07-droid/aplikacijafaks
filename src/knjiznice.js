// © 2026 Domen Arnuš. Vse pravice pridržane.
// Koda, formule in diagrami se naložijo šele, ko jih zapisek res potrebuje.
import svetla from 'highlight.js/styles/github.min.css?url'
import temna from 'highlight.js/styles/github-dark-dimmed.min.css?url'

let slog
export function nastaviSlogKode(temno) {
  if (!slog) { slog = document.createElement('link'); slog.rel = 'stylesheet'; document.head.append(slog) }
  slog.href = temno ? temna : svetla
}

const enkrat = {}
const nalozi = (ime, f) => (enkrat[ime] ??= f().catch(e => { delete enkrat[ime]; throw e }))

// Vrne true, če se je naložilo kaj novega in je treba predogled osvežiti
export async function pripraviZa(vsebina) {
  const cakam = []
  if (/```(?!mermaid)/.test(vsebina) && !window.hljs)
    cakam.push(nalozi('hljs', async () => { window.hljs = (await import('highlight.js/lib/common')).default }))
  if (/\$[^$]/.test(vsebina) && !window.katex)
    cakam.push(nalozi('katex', async () => {
      window.katex = (await Promise.all([import('katex'), import('katex/dist/katex.min.css')]))[0].default
    }))
  await Promise.all(cakam)
  return cakam.length > 0
}

export async function narisiDiagrame(temno) {
  if (!document.querySelector('.mermaid:not([data-processed])')) return
  await nalozi('mermaid', async () => { window.mermaid = (await import('mermaid')).default })
  window.mermaid.initialize({ startOnLoad: false, theme: temno ? 'dark' : 'default', securityLevel: 'strict' })
  await window.mermaid.run()
}
