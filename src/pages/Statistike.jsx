// © 2026 Domen Arnuš. Vse pravice pridržane.
import { ureTedna } from '../teden.js'
import Ikona from '../components/Ikona.jsx'
import { useState, useEffect } from 'react'
import { pridobiZapiske, pridobiNaloge, pridobiUrnik } from '../api.js'
import { useApp } from '../App.jsx'
import Stran, { Stevilke, Stolpci, DAN_KRATKO, oblika } from '../components/Stran.jsx'

export default function Statistike() {
  const { predmeti } = useApp()
  const [zapiski,  setZapiski]  = useState([])
  const [naloge,   setNaloge]   = useState([])
  const [dogodki,  setDogodki]  = useState([])
  const [nalaga,   setNalaga]   = useState(true)

  useEffect(() => {
    Promise.all([pridobiZapiske(), pridobiNaloge(), pridobiUrnik()])
      .then(([z, n, u]) => { setZapiski(z); setNaloge(n); setDogodki(ureTedna(u)) })
      .finally(() => setNalaga(false))
  }, [])

  if (nalaga) return <div className="nalagalnik" />

  // ── Summary ───────────────────────────────────────────────────────────────────
  const skupajZapiskov   = zapiski.length
  const skupajNalog      = naloge.length
  const opravljenihNalog = naloge.filter(n => n.opravljeno).length

  const pomoSesije = (() => {
    try { return JSON.parse(localStorage.getItem('studyos-pomo-sesije') || '[]') } catch { return [] }
  })()
  const skupajFokusMin = pomoSesije.filter(s => s.tip === 'fokus').reduce((a, s) => a + (s.trajanje || 0), 0)
  const skupajSesij    = pomoSesije.filter(s => s.tip === 'fokus').length

  const ocene = (() => {
    try { return Object.values(JSON.parse(localStorage.getItem('studyos-ocene') || '{}')).flat() } catch { return [] }
  })()
  const povprecnaOcena = ocene.length > 0
    ? (ocene.reduce((a, o) => a + o.vrednost, 0) / ocene.length).toFixed(2)
    : null

  // ── Per-subject ───────────────────────────────────────────────────────────────
  const predmetStatistike = predmeti.map(p => {
    const pZ = zapiski.filter(z => z.predmet === p.id)
    const pN = naloge.filter(n => n.predmet === p.id)
    const pO = pN.filter(n => n.opravljeno)
    const pU = dogodki.filter(d => d.predmet === p.id)
    return { ...p, zapiskov: pZ.length, nalog: pN.length, opravljenih: pO.length, ur: pU.length }
  }).filter(p => p.zapiskov > 0 || p.nalog > 0 || p.ur > 0)

  // ── Tags ──────────────────────────────────────────────────────────────────────
  const tagiCount = {}
  zapiski.forEach(z => (z.tagi || []).forEach(t => { tagiCount[t] = (tagiCount[t] || 0) + 1 }))
  naloge.forEach(n  => (n.tagi  || []).forEach(t => { tagiCount[t] = (tagiCount[t] || 0) + 1 }))
  const sortedTagi = Object.entries(tagiCount).sort((a, b) => b[1] - a[1]).slice(0, 24)

  // ── Activity last 30 days ─────────────────────────────────────────────────────
  const danes = new Date(); danes.setHours(12, 0, 0, 0)
  const aktivnostDni = {}
  for (let i = 29; i >= 0; i--) {
    const d = new Date(danes); d.setDate(danes.getDate() - i)
    aktivnostDni[d.toISOString().slice(0, 10)] = 0
  }
  zapiski.forEach(z => { const d = z.ustvarjen?.slice(0, 10); if (d && d in aktivnostDni) aktivnostDni[d]++ })
  naloge.forEach(n  => { const d = n.ustvarjena?.slice(0, 10); if (d && d in aktivnostDni) aktivnostDni[d]++ })
  const maxAkt = Math.max(1, ...Object.values(aktivnostDni))

  // ── Pomodoro last 14 days ─────────────────────────────────────────────────────
  const DNI_KR = ['P','T','S','Č','P','S','N']
  const pomo14Dni = []
  for (let i = 13; i >= 0; i--) {
    const d = new Date(danes); d.setDate(danes.getDate() - i)
    pomo14Dni.push(d.toISOString().slice(0, 10))
  }
  const minutePoD = {}
  pomo14Dni.forEach(d => { minutePoD[d] = 0 })
  pomoSesije.filter(s => s.tip === 'fokus').forEach(s => {
    const d = new Date(s.zacetek).toISOString().slice(0, 10)
    if (d in minutePoD) minutePoD[d] += (s.trajanje || 0)
  })
  const maxPomo = Math.max(1, ...Object.values(minutePoD))
  const danesTxt = danes.toISOString().slice(0, 10)

  // ── Per-subject napredek (new section) ───────────────────────────────────────
  const maxZapiski = Math.max(1, ...predmeti.map(p => zapiski.filter(z => z.predmet === p.id).length))
  const napredekPoP = predmeti.map(p => {
    const pZ = zapiski.filter(z => z.predmet === p.id).length
    const pN = naloge.filter(n => n.predmet === p.id)
    const pOpr = pN.filter(n => n.opravljeno).length
    const pPomo = pomoSesije.filter(s => s.predmet === p.id && s.tip === 'fokus')
    const pPomoMin = pPomo.reduce((a, s) => a + (s.trajanje || 0), 0)
    return { ...p, zapiskov: pZ, nalogStevilo: pN.length, opravljenih: pOpr, pomoMin: pPomoMin }
  })

  return (
    <Stran
      naslov="Statistike"
      povzetek={skupajSesij ? `${oblika(skupajSesij, 'seja', 'seji', 'seje', 'sej')} fokusa, skupaj ${Math.round(skupajFokusMin / 6) / 10} ure.`.replace('.', ',') : 'Zaženi fokus timer in tukaj se nabirajo ure učenja.'}
      className="statistike"
      stolpci="dva"
      pas={<>
        <Stevilke vrednosti={[
          { n: skupajZapiskov, opis: 'zapiskov' },
          { n: `${opravljenihNalog}/${skupajNalog}`, opis: 'opravljenih nalog' },
          { n: skupajFokusMin, opis: 'minut fokusa' },
          { n: povprecnaOcena?.replace('.', ',') ?? '–', opis: 'povprečna ocena' },
        ]} />
        {skupajFokusMin > 0 && <figure><figcaption>Minute fokusa, zadnjih 14 dni</figcaption><Stolpci podatki={pomo14Dni.map(d => ({ kljuc: d, zdaj: d === danesTxt, n: minutePoD[d], oznaka: DAN_KRATKO[new Date(d).getDay()], opis: `${new Date(d).toLocaleDateString('sl-SI')}: ${minutePoD[d]} min` }))} /></figure>}
      </>}
    >
      <section>
        <h2>Predmeti</h2>
        <div className="stat-tabela">
          <div><span /><span /><span>Zapiski</span><span>Naloge</span><span>Ure na teden</span><span>Fokus</span></div>
          {napredekPoP.map(p => (
            <div key={p.id}>
              <span style={{ color: p.barva }}><Ikona e={p.ikona} /></span><b>{p.ime}</b>
              <span>{p.zapiskov}</span>
              <span>{p.nalogStevilo ? `${p.opravljenih}/${p.nalogStevilo}` : '0'}</span>
              <span>{dogodki.filter(d => d.predmet === p.id).reduce((a, d) => a + (d.trajanje || 1), 0)}</span>
              <span>{String(Math.round(p.pomoMin / 6) / 10).replace('.', ',')} h</span>
              <i><i style={{ width: `${p.nalogStevilo ? p.opravljenih / p.nalogStevilo * 100 : 0}%`, background: p.barva }} /></i>
            </div>
          ))}
        </div>
        <div className="kartica">
          <div className="dash-kartica-naslov">Novi zapiski in naloge, zadnjih 30 dni</div>
          <div className="dnevi30">
            {Object.entries(aktivnostDni).map(([datum, st]) => <i key={datum} title={`${new Date(datum).toLocaleDateString('sl-SI')}: ${st}`} className={st ? 'da' : ''} style={{ height: `${Math.max(6, st / maxAkt * 100)}%` }} />)}
          </div>
        </div>
      </section>
      <section>
        <h2>Naloge po prioriteti</h2>
        {[['visoka', 'var(--rdeca)', 'Visoka'], ['srednja', 'var(--rumena)', 'Srednja'], ['nizka', 'var(--zelena)', 'Nizka']].map(([k, b, l]) => {
          const vse = naloge.filter(n => n.prioriteta === k), opr = vse.filter(n => n.opravljeno).length
          return (
            <div key={k} className="predmet-vrsta">
              <span><i className="pika" style={{ background: b }} /></span><b>{l}</b><small>{vse.length ? `${opr}/${vse.length} opravljenih` : 'ni nalog'}</small>
              <i><i style={{ width: `${vse.length ? opr / vse.length * 100 : 0}%`, background: b }} /></i>
            </div>
          )
        })}
      {/* Tag cloud */}
      {sortedTagi.length > 0 && (
        <div className="kartica" style={{  }}>
          <div className="dash-kartica-naslov">
            <i className="ti ti-tags" style={{ color: 'var(--modra)' }} /> Pogosti tagi
          </div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, padding: '4px 0' }}>
            {sortedTagi.map(([t, n]) => (
              <span key={t} className="tag" style={{
                fontSize: `${Math.min(1.15, 0.7 + n * 0.1)}rem`,
                padding: '4px 12px',
                opacity: Math.min(1, 0.55 + n * 0.1),
              }}>
                #{t} <span style={{ fontSize: '0.65em', opacity: 0.65 }}>×{n}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      {/* 8-tedenski fokus graf */}
      {skupajSesij > 0 && (() => {
        const tednov = 8
        const tedni = []
        for (let i = tednov - 1; i >= 0; i--) {
          const od = new Date(danes); od.setDate(danes.getDate() - i * 7 - danes.getDay() + 1)
          od.setHours(0, 0, 0, 0)
          const do_ = new Date(od); do_.setDate(od.getDate() + 6)
          const oznaka = `${od.getDate()}.${od.getMonth() + 1}`
          let min = 0
          pomoSesije.filter(s => s.tip === 'fokus').forEach(s => {
            const d = new Date(s.zacetek)
            if (d >= od && d <= do_) min += (s.trajanje || 0)
          })
          tedni.push({ oznaka, min, jeTedenski: i === 0 })
        }
        const maxT = Math.max(1, ...tedni.map(t => t.min))
        const skupajT = tedni.reduce((a, t) => a + t.min, 0)
        return (
          <div className="kartica" style={{  }}>
            <div className="dash-kartica-naslov" style={{ justifyContent: 'space-between' }}>
              <span><i className="ti ti-chart-histogram" style={{ color: '#8B5CF6' }} /> Ure fokusa, zadnjih 8 tednov</span>
              <span style={{ fontSize: '0.72rem', color: 'var(--besedilo3)', fontFamily: 'var(--mono)' }}>
                {Math.round(skupajT / 60 * 10) / 10} h
              </span>
            </div>
            <div className="pomo-graf">
              {tedni.map((t, i) => {
                const h = Math.max(4, Math.round((t.min / maxT) * 80))
                return (
                  <div key={i} className="pomo-graf-stolpec">
                    {t.min > 0 && <div className="pomo-graf-vrednost">{Math.round(t.min / 60 * 10) / 10}h</div>}
                    <div className="pomo-graf-palica" style={{
                      height: h,
                      background: t.jeTedenski ? '#8B5CF6' : '#8B5CF688',
                      border: t.jeTedenski ? '2px solid #7C3AED' : 'none',
                    }} title={`${t.oznaka}: ${t.min} min`} />
                    <div className="pomo-graf-oznaka" style={{ color: t.jeTedenski ? '#8B5CF6' : 'var(--besedilo3)', fontWeight: t.jeTedenski ? 700 : 400 }}>
                      {t.oznaka}
                    </div>
                  </div>
                )
              })}
            </div>
          </div>
        )
      })()}

      </section>
      <section className="cez">
      {/* Letna heatmap aktivnosti */}
      {(() => {
        const aktivnostData = JSON.parse(localStorage.getItem('studyos-aktivnost') || '[]')
        const pomoDatumi = pomoSesije
          .filter(s => s.tip === 'fokus')
          .map(s => s.zacetek ? new Date(s.zacetek).toISOString().slice(0, 10) : null)
          .filter(Boolean)

        // Merge vse aktivnosti
        const aktivMap = {}
        ;[...aktivnostData, ...pomoDatumi].forEach(d => {
          aktivMap[d] = (aktivMap[d] || 0) + 1
        })

        if (Object.keys(aktivMap).length === 0) return null

        // Zadnjih 52 tednov = 364 dni + danes
        const heatDni = []
        for (let i = 363; i >= 0; i--) {
          const d = new Date(danes); d.setDate(danes.getDate() - i)
          heatDni.push(d.toISOString().slice(0, 10))
        }
        const maks = Math.max(1, ...heatDni.map(d => aktivMap[d] || 0))

        function barvaIntenziteta(n) {
          if (n === 0) return 'var(--ozadje3)'
          const p = n / maks
          if (p < 0.25) return 'var(--modra)40'
          if (p < 0.5)  return 'var(--modra)70'
          if (p < 0.75) return 'var(--modra)aa'
          return 'var(--modra)'
        }

        // Group by weeks (columns)
        const tedni = []
        for (let i = 0; i < heatDni.length; i += 7) {
          tedni.push(heatDni.slice(i, i + 7))
        }

        const skupajAktivnihDni = heatDni.filter(d => aktivMap[d] > 0).length
        const maxZapored = (() => {
          let max = 0, cur = 0
          for (const d of heatDni) { if (aktivMap[d] > 0) { cur++; max = Math.max(max, cur) } else cur = 0 }
          return max
        })()

        return (
          <div className="kartica" style={{  }}>
            <div className="dash-kartica-naslov">
              <i className="ti ti-calendar-stats" style={{ color: 'var(--modra)' }} /> Letna aktivnost
              <span style={{ fontSize: '0.72rem', color: 'var(--besedilo3)', marginLeft: 'auto', fontFamily: 'var(--mono)' }}>
                {skupajAktivnihDni} aktivnih dni · {maxZapored} max zapored
              </span>
            </div>
            <div style={{ overflowX: 'auto', paddingBottom: 4 }}>
              <div style={{ display: 'flex', gap: 3, minWidth: 'max-content' }}>
                {tedni.map((teden, ti) => (
                  <div key={ti} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                    {teden.map(d => {
                      const n = aktivMap[d] || 0
                      const jeDanes = d === danesTxt
                      return (
                        <div
                          key={d}
                          title={`${d}: ${n} aktivnosti`}
                          style={{
                            width: 13, height: 13,
                            borderRadius: 3,
                            background: barvaIntenziteta(n),
                            border: jeDanes ? '1.5px solid var(--modra)' : 'none',
                            boxSizing: 'border-box',
                            cursor: 'default',
                            transition: 'background 0.2s',
                          }}
                        />
                      )
                    })}
                  </div>
                ))}
              </div>
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center', marginTop: 8, fontSize: '0.68rem', color: 'var(--besedilo3)' }}>
              <span>Manj</span>
              {[0, 0.25, 0.5, 0.75, 1].map((p, i) => (
                <div key={i} style={{ width: 13, height: 13, borderRadius: 3, background: barvaIntenziteta(Math.round(p * maks)) }} />
              ))}
              <span>Več</span>
            </div>
          </div>
        )
      })()}
      </section>
    </Stran>
  )
}
