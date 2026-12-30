import Profile from '../models/profile.model.js'

const writableFields = [
  'firstName', 'lastName', 'shortName', 'initials', 'title', 'location', 'phone', 'email',
  'githubUrl', 'avatarUrl', 'resumePath', 'yearsExperience', 'applicationCount',
  'summary', 'about', 'languages',
]

function pickProfileFields(body) {
  return Object.fromEntries(writableFields
    .filter((field) => body[field] !== undefined)
    .map((field) => [field, body[field]]))
}

async function read(req, res) {
  const profile = await Profile.findOne({ key: 'main' })
  if (!profile) return res.status(404).json({ error: 'Portfolio profile not found.' })
  return res.status(200).json(profile)
}

async function update(req, res) {
  const profile = await Profile.findOneAndUpdate(
    { key: 'main' },
    { $set: pickProfileFields(req.body), $setOnInsert: { key: 'main' } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true },
  )
  return res.status(200).json(profile)
}

export default { read, update }
