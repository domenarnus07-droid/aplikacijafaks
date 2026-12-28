// © 2026 Domen Arnuš. Vse pravice pridržane.
import mongoose from 'mongoose'

// Ocene, izpiti, navade, projekti in drugo, kar brskalnik hrani po ključih. Prazna vrednost pomeni izbrisano.
const stanjeSchema = new mongoose.Schema({
  lastnik:     { type: String, required: true },
  kljuc:       { type: String, required: true },
  vrednost:    { type: String, default: null },
  razlicica:   { type: Number, default: 1 },
  posodobljeno:{ type: Date, default: Date.now },
}, { versionKey: false })
stanjeSchema.index({ lastnik: 1, kljuc: 1 }, { unique: true })
stanjeSchema.index({ lastnik: 1, posodobljeno: 1 })

export default mongoose.model('Stanje', stanjeSchema)
