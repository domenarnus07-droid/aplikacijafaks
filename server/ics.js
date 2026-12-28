// © 2026 Domen Arnuš. Vse pravice pridržane.
// Branje koledarja iCalendar: vsak dogodek dobi krajevni datum, začetek in trajanje v urah.
import { krajevni, danTedna } from './cas.js'

const besedilo = s => s.replace(/\\([\\;,nN])/g, (_, z) => z === 'n' || z === 'N' ? '\n' : z).trim()

function cas(v) {
  const m = v?.match(/^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)?(Z)?$/)
  if (!m) return null
  const [, l, me, d, h, mi, , z] = m
  return z ? krajevni(new Date(Date.UTC(l, me - 1, d, h, mi))) : { datum: `${l}-${me}-${d}`, min: +h * 60 + +mi }
}

export function beriICS(vsebina) {
  const dogodki = []
  for (const blok of vsebina.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1)) {
    const polja = {}
    for (const v of blok.split('END:VEVENT')[0].split(/\r?\n/)) {
      const m = v.match(/^([A-Z-]+)(?:;(?:[^":]|"[^"]*")*)?:(.*)$/)
      if (m) polja[m[1]] ??= m[2]
    }
    const od = cas(polja.DTSTART?.trim()), doT = cas(polja.DTEND?.trim())
    if (!od || polja.STATUS?.trim() === 'CANCELLED') continue
    const traja = doT ? (Date.parse(doT.datum) - Date.parse(od.datum)) / 6e4 + doT.min - od.min : 60
    if (traja <= 0 || traja > 16 * 60) continue
    dogodki.push({
      uid: (polja.UID || '').trim() || `${polja.DTSTART}|${polja.SUMMARY}`,
      naslov: besedilo(polja.SUMMARY || 'Brez naslova'), opis: besedilo(polja.DESCRIPTION || ''), prostor: besedilo(polja.LOCATION || ''),
      datum: od.datum, dan: danTedna(od.datum), ura: od.min / 60, trajanje: traja / 60,
    })
  }
  return dogodki
}
