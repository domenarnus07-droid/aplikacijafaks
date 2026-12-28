// © 2026 Domen Arnuš. Vse pravice pridržane.
// Ročno vpisane ure veljajo vsak teden, ure iz Wise Timetable pa samo na svoj datum.
export const iso = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
export const dodajDni = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
export const danTedna = d => (d.getDay() + 6) % 7
export const ponedeljek = (d = new Date()) => dodajDni(d, -danTedna(d))
export const ureDneva = (urnik, d = new Date()) => { const i = iso(d), dan = danTedna(d); return urnik.filter(u => u.datum ? u.datum === i : u.dan === dan) }
export const ureTedna = (urnik, pon = ponedeljek()) => { const od = iso(pon), doD = iso(dodajDni(pon, 6)); return urnik.filter(u => !u.datum || (u.datum >= od && u.datum <= doD)) }
export const uraMin = h => `${Math.floor(h + 1e-6)}:${String(Math.round((h % 1) * 60) % 60).padStart(2, '0')}`
export const zapisCasa = u => `${uraMin(u.ura)} do ${uraMin(u.ura + u.trajanje)}`
