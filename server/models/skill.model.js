import mongoose from 'mongoose'

const skillSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
  category: { type: String, required: true, trim: true, lowercase: true, maxlength: 80 },
  categoryLabel: { type: String, required: true, trim: true, maxlength: 120 },
  categoryLabelFr: { type: String, required: true, trim: true, maxlength: 120 },
  name: { type: String, required: true, trim: true, maxlength: 100 },
  sortOrder: { type: Number, min: 0, default: 0 },
}, { timestamps: true })

export default mongoose.models.Skill || mongoose.model('Skill', skillSchema)
