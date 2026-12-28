// © 2026 Domen Arnuš. Vse pravice pridržane.
import mongoose from 'mongoose'

const urniskiDogodekSchema = new mongoose.Schema({
  lastnik:  { type: String, default: null, index: true },
  naslov:   { type: String, required: true, trim: true },
  dan:      { type: Number, required: true, min: 0, max: 6 },   // 0=pon … 6=ned
  ura:      { type: Number, required: true, min: 0, max: 23.99 },
  trajanje: { type: Number, default: 1, min: .25, max: 16 },    // v urah
  barva:    { type: String, default: '#2563EB' },
  predmet:  { type: String, default: '' },
  // Samo ure iz uvoženega urnika: veljajo za en datum in se ob osvežitvi zamenjajo
  datum:     { type: String },
  vir:       { type: String },
  uid:       { type: String },
  vrsta:     { type: String },
  prostor:   { type: String },
  izvajalec: { type: String },
})

urniskiDogodekSchema.index({ lastnik: 1, uid: 1 }, { unique: true, partialFilterExpression: { uid: { $type: 'string' } } })

export default mongoose.model('UrniskiDogodek', urniskiDogodekSchema)
