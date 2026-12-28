// © 2026 Domen Arnuš. Vse pravice pridržane.
import mongoose from 'mongoose'

// Povezave računa z drugimi aplikacijami. Naslov Discordovega webhooka je skrivnost in ne gre nikoli nazaj v brskalnik.
const povezavaSchema = new mongoose.Schema({
  lastnik: { type: String, required: true, unique: true },
  discord: {
    naslov:   { type: String, default: null },
    kanal:    { type: String, default: '' },
    vklopljeno: { type: Boolean, default: true },
    roki:     { type: Boolean, default: true },
    izpiti:   { type: Boolean, default: true },
    ure:      { type: Boolean, default: true },
    zjutraj:  { type: Number, default: 7, min: 5, max: 12 },   // ura jutranjega pregleda
    prej:     { type: Number, default: 15, min: 5, max: 60 },  // minut pred uro
    napaka:   { type: String, default: '' },
  },
  wise: {
    naslov:   { type: String, default: null },
    ime:      { type: String, default: '' },
    osvezeno: { type: Date, default: null },
    napaka:   { type: String, default: '' },
  },
}, { versionKey: false })

export default mongoose.model('Povezava', povezavaSchema)
