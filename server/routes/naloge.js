// © 2026 Domen Arnuš. Vse pravice pridržane.
import Naloga from '../models/Naloga.js'
import { zasebnePoti } from '../zasebno.js'

export default zasebnePoti(Naloga, { ustvarjena: -1 }, 'Naloga ni bila najdena')
