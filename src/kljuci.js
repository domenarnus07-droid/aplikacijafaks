// © 2026 Domen Arnuš. Vse pravice pridržane.
// Kateri podatki iz brskalnika gredo v račun. Ključi za AI, prijava in videz ostanejo v napravi.
const STALNI = 'ocene izpiti navade navade-vnosi navade-seznam projekti projekti-naloge semestri sem-cilji predmeti cilji sticky sticky-notes sr-kartice kviz-statistike miselni-vzoreci bralnik dosezki aktivni-dnevi aktivnost pomo-sesije pomo-casi ime dash-config dash-cilj-ure oc-formule oc-nacrti privzeti-predmet dnevni-opomnik'
const VZOREC = new RegExp(`^studyos-(?:(?:${STALNI.replace(/ /g, '|')})$|(?:sr|podnaloge|komentarji|refl|teden|danes)-[\\w.:-]{1,80}$)`)
export const greVRacun = k => typeof k === 'string' && VZOREC.test(k)
