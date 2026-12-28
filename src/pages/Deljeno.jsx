// © 2026 Domen Arnuš. Vse pravice pridržane.
// Deljeni zapisek: samo za branje, brez prijave.
import { Noga } from '../components/Stran.jsx'
import { useState, useEffect, useMemo } from 'react'
import { pripraviZa, narisiDiagrame, nastaviSlogKode } from '../knjiznice.js'
import { renderMd } from '../markdown.js'

export default function Deljeno({ zeton }) {
  const [z, setZ] = useState(null)
  const [napaka, setNapaka] = useState('')
  const [knjiznice, setKnjiznice] = useState(0)
  const temno = useMemo(() => matchMedia('(prefers-color-scheme: dark)').matches, [])

  useEffect(() => {
    document.body.classList.toggle('temno', temno)
    nastaviSlogKode(temno)
    const m = document.createElement('meta'); m.name = 'robots'; m.content = 'noindex'; document.head.append(m)
    fetch(`/api/deljeno/${zeton}`)
      .then(async r => { const d = await r.json(); if (!r.ok) throw new Error(d.napaka); return d })
      .then(d => { document.title = `${d.naslov} · StudyOS`; setZ(d) })
      .catch(e => setNapaka(e instanceof TypeError ? 'Ni povezave s strežnikom. Poskusi znova čez trenutek.' : e.message))
  }, [zeton, temno])

  const html = useMemo(() => z ? renderMd(z.vsebina || '') : '', [z, knjiznice])
  useEffect(() => {
    if (!z) return
    pripraviZa(z.vsebina || '').then(novo => { if (novo) setKnjiznice(n => n + 1) }).catch(() => {})
  }, [z])
  useEffect(() => { if (html) narisiDiagrame(temno).catch(() => {}) }, [html, temno])

  return (
    <div className="deljeno">
      <header><a href="/"><span><i className="ti ti-school" /></span>StudyOS</a><button onClick={() => print()} disabled={!z}><i className="ti ti-printer" />Natisni</button></header>
      <main>
        {napaka ? <div className="deljeno-prazno"><h1>Zapiska ni</h1><p>{napaka}</p></div>
          : !z ? <div className="stran-nalaga"><div className="nalagalnik" /></div>
          : <article>
              <h1>{z.naslov}</h1>
              <time>Zadnja sprememba {new Date(z.posodobljen).toLocaleDateString('sl-SI', { day: 'numeric', month: 'long', year: 'numeric' })}</time>
              <div className="md-predogled" dangerouslySetInnerHTML={{ __html: html }} onClick={e => { if (e.target.closest('.wiki-link, .md-checkbox')) e.preventDefault() }} />
            </article>}
      </main>
      <Noga />
    </div>
  )
}
