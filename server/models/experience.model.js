import mongoose from 'mongoose'
import { addDateRange } from './dateRange.js'

const experienceSchema = new mongoose.Schema({
  slug: { type: String, required: true, unique: true, trim: true, lowercase: true },
  title: { type: String, required: true, trim: true, maxlength: 180 },
  titleFr: { type: String, trim: true, maxlength: 180, default: '' },
  employer: { type: String, required: true, trim: true, maxlength: 240 },
  location: { type: String, trim: true, maxlength: 160, default: '' },
  locationFr: { type: String, trim: true, maxlength: 160, default: '' },
  completionDate: { type: String, trim: true, maxlength: 80, default: '' },
  description: { type: String, required: true, trim: true, maxlength: 3000 },
  descriptionFr: { type: String, trim: true, maxlength: 3000, default: '' },
  highlights: [{ type: String, trim: true, maxlength: 1000 }],
  highlightsFr: [{ type: String, trim: true, maxlength: 1000 }],
  sortOrder: { type: Number, min: 0, default: 1000, validate: Number.isInteger },
}, { timestamps: true })

addDateRange(experienceSchema)

export default mongoose.models.Experience || mongoose.model('Experience', experienceSchema)
