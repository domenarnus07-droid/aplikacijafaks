// © 2026 Domen Arnuš. Vse pravice pridržane.
import mongoose from 'mongoose'

// Kaj je že šlo v Discord. Enoličen ključ prepreči dvojna sporočila tudi po ponovnem zagonu, po treh dneh se zapis izbriše sam.
const poslanoSchema = new mongoose.Schema({
  _id: String,
  ob:  { type: Date, default: Date.now, expires: 3 * 24 * 3600 },
}, { versionKey: false })

export default mongoose.model('Poslano', poslanoSchema)
