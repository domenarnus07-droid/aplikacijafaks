// © 2026 Domen Arnuš. Vse pravice pridržane.
import mongoose from 'mongoose'

// Povezave računa z drugimi aplikacijami
const povezavaSchema = new mongoose.Schema({
  lastnik: { type: String, required: true, unique: true },
  wise: {
    naslov:   { type: String, default: null },
    ime:      { type: String, default: '' },
    glavna:   { type: String, default: '' },   // npr. ITK 1 VS
    izbrane:  { type: [String], default: [] }, // npr. ITK 1 VS RV - 1. sk
    osvezeno: { type: Date, default: null },
    napaka:   { type: String, default: '' },
  },
}, { versionKey: false })

export default mongoose.model('Povezava', povezavaSchema)
