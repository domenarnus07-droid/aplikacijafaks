// © 2026 Domen Arnuš. Vse pravice pridržane.
// Čas v Sloveniji ne glede na to, v katerem pasu teče strežnik.
const F = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Ljubljana', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })

export function krajevni(d = new Date()) {
  const p = Object.fromEntries(F.formatToParts(d).map(x => [x.type, x.value]))
  return { datum: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute }
}
export const premakni = (datum, dni) => new Date(Date.parse(datum) + dni * 864e5).toISOString().slice(0, 10)
export const danTedna = datum => (new Date(datum).getUTCDay() + 6) % 7   // 0 = ponedeljek
export const razlikaDni = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5)
export const zapisUre = h => `${Math.floor(h)}:${String(Math.round((h % 1) * 60)).padStart(2, '0')}`
