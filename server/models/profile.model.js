import mongoose from 'mongoose'

const localizedSchema = new mongoose.Schema({
  en: { type: String, trim: true, default: '' },
  fr: { type: String, trim: true, default: '' },
}, { _id: false })

const profileSchema = new mongoose.Schema({
  key: { type: String, default: 'main', unique: true, immutable: true },
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, required: true, trim: true, maxlength: 120 },
  shortName: { type: String, required: true, trim: true, maxlength: 80 },
  initials: { type: String, required: true, trim: true, maxlength: 8 },
  title: { type: localizedSchema, required: true },
  location: { type: localizedSchema, required: true },
  phone: { type: String, trim: true, maxlength: 40, default: '' },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  githubUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  avatarUrl: { type: String, trim: true, maxlength: 2048, default: '' },
  resumePath: { type: String, trim: true, maxlength: 2048, default: '' },
  yearsExperience: { type: String, trim: true, maxlength: 40, default: '' },
  applicationCount: { type: String, trim: true, maxlength: 40, default: '' },
  summary: { type: localizedSchema, required: true },
  about: { type: localizedSchema, required: true },
  languages: {
    en: { type: [String], default: [] },
    fr: { type: [String], default: [] },
  },
}, { timestamps: true })

profileSchema.virtual('fullName').get(function fullName() {
  return `${this.firstName} ${this.lastName}`.trim()
})
profileSchema.virtual('phoneHref').get(function phoneHref() {
  return this.phone ? `tel:${this.phone.replace(/[^\d+]/g, '')}` : ''
})
profileSchema.set('toJSON', { virtuals: true })
profileSchema.set('toObject', { virtuals: true })

export default mongoose.models.Profile || mongoose.model('Profile', profileSchema)
