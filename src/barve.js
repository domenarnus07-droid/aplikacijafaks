// © 2026 Domen Arnuš. Vse pravice pridržane.
// Ura v urniku ima svojo barvo, če jo je uporabnik izbral, sicer barvo predmeta.
export const PRIVZETA_BARVA = '#2563EB'
export const barvaUre = (u, predmeti) =>
  (u.barva && u.barva.toUpperCase() !== PRIVZETA_BARVA && u.barva) || predmeti.find(p => p.id === u.predmet)?.barva || u.barva || PRIVZETA_BARVA

export const BARVE_AKCENTA = [
  ['#2563EB', 'Modra'], ['#7C3AED', 'Vijolična'], ['#059669', 'Zelena'], ['#DC2626', 'Rdeča'], ['#D97706', 'Oranžna'], ['#DB2777', 'Roza'], ['#0891B2', 'Cianova'],
]
