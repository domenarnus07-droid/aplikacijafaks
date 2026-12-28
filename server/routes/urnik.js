// © 2026 Domen Arnuš. Vse pravice pridržane.
import UrniskiDogodek from '../models/UrniskiDogodek.js'
import { zasebnePoti } from '../zasebno.js'

export default zasebnePoti(UrniskiDogodek, { dan: 1, ura: 1 }, 'Urniški vnos ni bil najden')
