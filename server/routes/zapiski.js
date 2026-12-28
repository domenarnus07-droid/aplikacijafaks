// © 2026 Domen Arnuš. Vse pravice pridržane.
import Zapisek from '../models/Zapisek.js'
import { zasebnePoti } from '../zasebno.js'

export default zasebnePoti(Zapisek, { posodobljen: -1 }, 'Zapisek ni bil najden')
