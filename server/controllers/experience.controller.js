import mongoose from 'mongoose'
import Experience from '../models/experience.model.js'

const fields = ['slug', 'title', 'titleFr', 'employer', 'location', 'locationFr', 'completionDate',
  'startDate', 'endDate', 'description', 'descriptionFr', 'highlights', 'highlightsFr', 'sortOrder']
const pickFields = (body) => Object.fromEntries(fields.filter((field) => body[field] !== undefined).map((field) => [field, body[field]]))

async function list(req, res) {
  const records = await Experience.find().sort({ sortOrder: 1, createdAt: -1, _id: -1 })
  return res.status(200).json(records)
}

async function create(req, res) {
  const record = await Experience.create(pickFields(req.body))
  return res.status(201).json(record)
}

async function update(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'The supplied experience id is invalid.' })
  const record = await Experience.findById(req.params.id)
  if (!record) return res.status(404).json({ error: 'Experience not found.' })
  record.set(pickFields(req.body))
  await record.save()
  return res.status(200).json(record)
}

async function remove(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) return res.status(400).json({ error: 'The supplied experience id is invalid.' })
  const record = await Experience.findByIdAndDelete(req.params.id)
  if (!record) return res.status(404).json({ error: 'Experience not found.' })
  return res.status(204).end()
}

export default { list, create, update, remove }
