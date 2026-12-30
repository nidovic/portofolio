import mongoose from 'mongoose'
import Skill from '../models/skill.model.js'

const writableFields = ['slug', 'category', 'categoryLabel', 'categoryLabelFr', 'name', 'sortOrder']

function pickSkillFields(body) {
  return Object.fromEntries(writableFields
    .filter((field) => body[field] !== undefined)
    .map((field) => [field, body[field]]))
}

async function list(req, res) {
  const skills = await Skill.find().sort({ sortOrder: 1, name: 1 })
  return res.status(200).json(skills)
}

async function create(req, res) {
  const skill = await Skill.create(pickSkillFields(req.body))
  return res.status(201).json(skill)
}

async function update(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'The supplied skill id is invalid.' })
  }
  const skill = await Skill.findById(req.params.id)
  if (!skill) return res.status(404).json({ error: 'Skill not found.' })
  skill.set(pickSkillFields(req.body))
  await skill.save()
  return res.status(200).json(skill)
}

async function remove(req, res) {
  if (!mongoose.isValidObjectId(req.params.id)) {
    return res.status(400).json({ error: 'The supplied skill id is invalid.' })
  }
  const skill = await Skill.findByIdAndDelete(req.params.id)
  if (!skill) return res.status(404).json({ error: 'Skill not found.' })
  return res.status(204).end()
}

export default { list, create, update, remove }
