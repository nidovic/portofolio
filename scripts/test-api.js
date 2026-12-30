import 'dotenv/config'
import assert from 'node:assert/strict'
import { randomBytes } from 'node:crypto'
import mongoose from 'mongoose'
import config from '../config/config.js'
import { connectDatabase } from '../server/db/connect.js'
import app from '../server/express.js'
import Contact from '../server/models/contact.model.js'
import Experience from '../server/models/experience.model.js'
import Project from '../server/models/project.model.js'
import Profile from '../server/models/profile.model.js'
import Qualification from '../server/models/qualification.model.js'
import Skill from '../server/models/skill.model.js'
import User from '../server/models/user.model.js'

const createdIds = { contacts: [], projects: [], qualifications: [], experiences: [], skills: [], users: [] }
let server
let originalProfile

async function request(method, path, { body, token } = {}) {
  const response = await fetch(`${server.baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  })
  const data = response.status === 204 ? null : await response.json()
  console.info(`${method} ${path} -> ${response.status}`)
  return { status: response.status, data }
}

async function expectStatus(method, path, status, options) {
  const response = await request(method, path, options)
  assert.equal(response.status, status, `${method} ${path} returned an unexpected status`)
  return response.data
}

async function testCollection(resource, body, adminToken, fieldToUpdate, regularToken) {
  const created = await expectStatus('POST', `/api/${resource}`, 201, {
    body,
    token: resource === 'contacts' ? undefined : adminToken,
  })
  assert.ok(created._id, `${resource} create response should contain an id`)
  if (resource === 'users') assert.equal('passwordHash' in created, false, 'user responses must not expose password hashes')
  createdIds[resource].push(created._id)
  if (resource === 'contacts') {
    const regularContact = await expectStatus('GET', `/api/contacts/${created._id}`, 200, { token: regularToken })
    assert.equal(regularContact._id, created._id, 'regular users should be able to read contact records')
  }
  await expectStatus('PUT', `/api/${resource}/${created._id}`, 403, {
    body: { [fieldToUpdate]: 'Regular users cannot change records.' },
    token: regularToken,
  })
  await expectStatus('DELETE', `/api/${resource}/${created._id}`, 403, { token: regularToken })

  const list = await expectStatus('GET', `/api/${resource}`, 200, { token: adminToken })
  assert.ok(list.some((record) => record._id === created._id), `${resource} list should include the created record`)

  const item = await expectStatus('GET', `/api/${resource}/${created._id}`, 200, { token: adminToken })
  assert.equal(item._id, created._id)
  if (resource === 'projects' || resource === 'qualifications') {
    if (resource === 'projects') {
      assert.equal(item.challenge, body.challenge)
      const changed = await expectStatus('PUT', `/api/projects/${created._id}`, 200, {
        body: { approach: 'Updated approach', challengeFr: 'Défi modifié' }, token: adminToken,
      })
      assert.equal(changed.approach, 'Updated approach')
      assert.equal(changed.challengeFr, 'Défi modifié')
    }
    const later = await expectStatus('POST', `/api/${resource}`, 201, {
      body: { ...body, slug: `${body.slug}-order`, sortOrder: 1010 },
      token: adminToken,
    })
    createdIds[resource].push(later._id)
    const ordered = await expectStatus('GET', `/api/${resource}`, 200)
    assert.ok(ordered.findIndex((record) => record._id === created._id) < ordered.findIndex((record) => record._id === later._id))
    await expectStatus('PUT', `/api/${resource}/${created._id}`, 400, { body: { sortOrder: -1 }, token: adminToken })
    await expectStatus('PUT', `/api/${resource}/${created._id}`, 400, { body: { sortOrder: 1.5 }, token: adminToken })
    await expectStatus('PUT', `/api/${resource}/${created._id}`, 200, { body: { sortOrder: 1011 }, token: adminToken })
    const reordered = await expectStatus('GET', `/api/${resource}`, 200)
    assert.ok(reordered.findIndex((record) => record._id === later._id) < reordered.findIndex((record) => record._id === created._id))
    const model = resource === 'projects' ? Project : Qualification
    await model.collection.updateOne({ _id: new mongoose.Types.ObjectId(created._id) }, { $unset: { sortOrder: '' } })
    const legacy = await expectStatus('GET', `/api/${resource}`, 200)
    assert.equal(legacy.find((record) => record._id === created._id).sortOrder, 1000)
    assert.ok(legacy.findIndex((record) => record._id === created._id) < legacy.findIndex((record) => record._id === later._id))
    await expectStatus('DELETE', `/api/${resource}/${later._id}`, 204, { token: adminToken })
    createdIds[resource] = createdIds[resource].filter((id) => id !== later._id)
    assert.equal(item.startDate, body.startDate)
    assert.equal(item.endDate, body.endDate)
    await expectStatus('PUT', `/api/${resource}/${created._id}`, 400, {
      body: { endDate: '2023-12-31' },
      token: adminToken,
    })
    const unchanged = await expectStatus('GET', `/api/${resource}/${created._id}`, 200, { token: adminToken })
    assert.equal(unchanged.endDate, body.endDate)
  }
  if (resource === 'users') assert.equal('passwordHash' in item, false, 'user read must not expose password hashes')

  const updatedValue = resource === 'contacts' ? 'updated@example.test' : `Updated ${String(body[fieldToUpdate] || body.title || 'record')}`
  const updated = await expectStatus('PUT', `/api/${resource}/${created._id}`, 200, {
    body: { [fieldToUpdate]: updatedValue },
    token: adminToken,
  })
  if (resource === 'contacts') assert.equal(updated.email, updatedValue)
  if (resource === 'users') assert.equal('passwordHash' in updated, false, 'user update must not expose password hashes')

  await expectStatus('DELETE', `/api/${resource}/${created._id}`, 204, { token: adminToken })
  createdIds[resource] = createdIds[resource].filter((id) => id !== created._id)
  await expectStatus('GET', `/api/${resource}/${created._id}`, 404, { token: adminToken })
}

async function testPortfolioProfile(adminToken, regularToken) {
  originalProfile = await Profile.findOne({ key: 'main' }).lean()
  const initialProfile = {
    firstName: 'API',
    lastName: 'Test Profile',
    shortName: 'API Tester',
    initials: 'AT',
    title: { en: 'Test Developer', fr: 'Développeur de test' },
    location: { en: 'Test City', fr: 'Ville de test' },
    phone: '+16135550101',
    email: 'api-profile@example.test',
    githubUrl: 'https://github.com/example',
    avatarUrl: 'https://example.test/avatar.png',
    resumePath: '/resume.pdf',
    yearsExperience: '5+',
    applicationCount: '9',
    summary: { en: 'A temporary test profile summary.', fr: 'Un résumé temporaire de profil de test.' },
    about: { en: 'Temporary API test profile.', fr: 'Profil de test API temporaire.' },
    languages: { en: ['English'], fr: ['Anglais'] },
  }
  const created = await expectStatus('PUT', '/api/profile', 200, { body: initialProfile, token: adminToken })
  assert.equal(created.firstName, initialProfile.firstName)
  assert.equal(created.fullName, 'API Test Profile')
  assert.equal(created.phoneHref, 'tel:+16135550101')
  const publicProfile = await expectStatus('GET', '/api/profile', 200)
  assert.equal(publicProfile.email, initialProfile.email, 'profile reads should be public')
  await expectStatus('PUT', '/api/profile', 403, {
    body: { ...initialProfile, firstName: 'Unauthorized' },
    token: regularToken,
  })
  const updated = await expectStatus('PUT', '/api/profile', 200, {
    body: { ...initialProfile, firstName: 'Updated API' },
    token: adminToken,
  })
  assert.equal(updated.fullName, 'Updated API Test Profile')
}

async function testSkills(adminToken, regularToken) {
  const slug = `api-test-skill-${Date.now()}`
  const body = {
    slug,
    category: 'api-tests',
    categoryLabel: 'API Tests',
    categoryLabelFr: 'Tests API',
    name: 'Temporary skill',
    sortOrder: 1,
  }
  await expectStatus('POST', '/api/skills', 401, { body })
  await expectStatus('POST', '/api/skills', 403, { body, token: regularToken })
  const created = await expectStatus('POST', '/api/skills', 201, { body, token: adminToken })
  createdIds.skills.push(created._id)
  assert.equal(created.slug, slug)
  const publicList = await expectStatus('GET', '/api/skills', 200)
  assert.ok(publicList.some((skill) => skill._id === created._id), 'public skill list should include created skills')
  await expectStatus('PUT', `/api/skills/${created._id}`, 403, {
    body: { ...body, name: 'Unauthorized change' },
    token: regularToken,
  })
  const updated = await expectStatus('PUT', `/api/skills/${created._id}`, 200, {
    body: { ...body, name: 'Updated temporary skill' },
    token: adminToken,
  })
  assert.equal(updated.name, 'Updated temporary skill')
  await expectStatus('DELETE', `/api/skills/${created._id}`, 403, { token: regularToken })
  await expectStatus('DELETE', `/api/skills/${created._id}`, 204, { token: adminToken })
  createdIds.skills = createdIds.skills.filter((id) => id !== created._id)
}

async function testExperiences(adminToken, regularToken) {
  const body = {
    slug: `api-test-experience-${Date.now()}`, title: 'Developer', employer: 'Test company',
    description: 'Temporary experience', highlights: ['First achievement'], sortOrder: 3,
  }
  await expectStatus('POST', '/api/experiences', 401, { body })
  await expectStatus('POST', '/api/experiences', 403, { body, token: regularToken })
  const created = await expectStatus('POST', '/api/experiences', 201, { body, token: adminToken })
  createdIds.experiences.push(created._id)
  assert.ok((await expectStatus('GET', '/api/experiences', 200)).some((record) => record._id === created._id))
  await expectStatus('PUT', `/api/experiences/${created._id}`, 400, { body: { sortOrder: -1 }, token: adminToken })
  const updated = await expectStatus('PUT', `/api/experiences/${created._id}`, 200, {
    body: { highlights: ['Updated achievement'] }, token: adminToken,
  })
  assert.deepEqual(updated.highlights, ['Updated achievement'])
  await expectStatus('DELETE', `/api/experiences/${created._id}`, 403, { token: regularToken })
  await expectStatus('DELETE', `/api/experiences/${created._id}`, 204, { token: adminToken })
  createdIds.experiences = createdIds.experiences.filter((id) => id !== created._id)
}

async function runApiTests() {
  if (!config.jwtSecret || config.jwtSecret.length < 32) {
    throw new Error('Set a local JWT_SECRET of at least 32 characters before running API tests.')
  }
  await connectDatabase()
  const listener = await new Promise((resolve) => {
    const testServer = app.listen(0, '127.0.0.1', () => resolve(testServer))
  })
  server = { listener, baseUrl: `http://127.0.0.1:${listener.address().port}` }

  const adminPassword = randomBytes(24).toString('base64url')
  const admin = await new User({
    name: 'Temporary API Test Admin',
    email: `api-test-admin-${Date.now()}@example.test`,
    password: adminPassword,
    role: 'admin',
  }).save()
  createdIds.users.push(admin._id)
  const adminSignIn = await expectStatus('POST', '/api/auth/signin', 200, {
    body: { email: admin.email, password: adminPassword },
  })
  assert.equal('passwordHash' in adminSignIn.user, false, 'sign-in response must not expose password hashes')
  const adminToken = adminSignIn.token

  await expectStatus('POST', '/api/auth/signin', 401, {
    body: { email: admin.email, password: 'incorrect-password' },
  })
  await expectStatus('GET', '/api/auth/me', 401, { token: 'invalid-token' })
  await expectStatus('GET', '/api/not-a-route', 404)
  await expectStatus('DELETE', `/api/users/${admin._id}`, 409, { token: adminToken })
  for (const resource of ['contacts', 'projects', 'qualifications', 'users']) {
    const missingId = new mongoose.Types.ObjectId()
    await expectStatus('GET', `/api/${resource}/invalid-id`, 400, { token: adminToken })
    await expectStatus('GET', `/api/${resource}/${missingId}`, 404, { token: adminToken })
    await expectStatus('PUT', `/api/${resource}/${missingId}`, 404, { token: adminToken, body: {} })
    await expectStatus('DELETE', `/api/${resource}/${missingId}`, 404, { token: adminToken })
  }

  await expectStatus('GET', '/', 200)
  await expectStatus('GET', '/api/health', 200)
  await expectStatus('GET', '/api/projects', 200)
  await expectStatus('GET', '/api/qualifications', 200)
  await expectStatus('GET', '/api/skills', 200)

  const regularUserCredentials = {
    name: 'Temporary API Test User',
    email: `api-test-user-${Date.now()}@example.test`,
    password: randomBytes(24).toString('base64url'),
    role: 'admin',
  }
  const regularUserResponse = await expectStatus('POST', '/api/auth/signup', 201, { body: regularUserCredentials })
  assert.equal(regularUserResponse.user.role, 'user', 'public sign-up must not allow role escalation')
  assert.equal('passwordHash' in regularUserResponse.user, false, 'sign-up response must not expose password hashes')
  createdIds.users.push(regularUserResponse.user._id)
  const persistedSignupUser = await User.findById(regularUserResponse.user._id).select('+passwordHash')
  assert.match(persistedSignupUser.passwordHash, /^\$2[aby]\$/, 'stored passwords must use bcrypt hashes')
  assert.notEqual(persistedSignupUser.passwordHash, regularUserCredentials.password)
  const regularSignIn = await expectStatus('POST', '/api/auth/signin', 200, {
    body: { email: regularUserCredentials.email, password: regularUserCredentials.password },
  })
  const regularToken = regularSignIn.token
  await expectStatus('GET', '/api/contacts', 200, { token: regularToken })
  await expectStatus('GET', '/api/projects', 200, { token: regularToken })
  await expectStatus('GET', '/api/qualifications', 200, { token: regularToken })
  await testPortfolioProfile(adminToken, regularToken)
  await testSkills(adminToken, regularToken)
  await testExperiences(adminToken, regularToken)

  await expectStatus('GET', '/api/contacts', 401)
  await expectStatus('GET', '/api/users', 403, { token: regularToken })
  await expectStatus('POST', '/api/projects', 401, { body: { title: 'Unauthorized', description: 'Should be blocked' } })
  await expectStatus('POST', '/api/projects', 403, { body: { title: 'Forbidden', description: 'Should be blocked' }, token: regularToken })

  await testCollection('contacts', {
    firstName: 'API',
    lastName: 'Test',
    email: 'api-test@example.test',
    phone: '+16135550100',
    message: 'Temporary API integration test contact.',
  }, adminToken, 'email', regularToken)

  const projectSlug = `api-test-${Date.now()}`
  await testCollection('projects', {
    slug: projectSlug,
    title: 'Temporary API Test Project',
    startDate: '2024-01-01',
    endDate: '2026-10-15',
    description: 'Temporary project record for CRUD verification.',
    descriptionFr: 'Projet temporaire de test CRUD.',
    challenge: 'Temporary challenge',
    approach: 'Temporary approach',
    stack: ['Node.js'],
  }, adminToken, 'title', regularToken)

  const qualificationSlug = `api-test-${Date.now()}`
  await testCollection('qualifications', {
    slug: qualificationSlug,
    title: 'Temporary API Test Qualification',
    titleFr: 'Qualification temporaire de test',
    startDate: '2024-01-01',
    endDate: '2026-10-15',
    description: 'Temporary qualification record for CRUD verification.',
    descriptionFr: 'Qualification temporaire pour valider le CRUD.',
  }, adminToken, 'title', regularToken)

  const userEmail = `api-test-managed-${Date.now()}@example.test`
  await testCollection('users', {
    name: 'Temporary Managed User',
    email: userEmail,
    password: randomBytes(24).toString('base64url'),
  }, adminToken, 'name', regularToken)

  const promotedId = regularUserResponse.user._id
  await expectStatus('PUT', `/api/users/${promotedId}`, 401, { body: { role: 'admin' } })
  await expectStatus('PUT', `/api/users/${promotedId}`, 403, { body: { role: 'admin' }, token: regularToken })
  const promoted = await expectStatus('PUT', `/api/users/${promotedId}`, 200, { body: { role: 'admin' }, token: adminToken })
  assert.equal(promoted.role, 'admin', 'administrator should be able to promote a user')
  assert.equal('passwordHash' in promoted, false, 'promotion response must not expose password hashes')
  assert.equal((await User.findById(promotedId)).role, 'admin', 'promotion must persist in MongoDB')
  await expectStatus('GET', '/api/users', 200, { token: regularToken })
  const promotedSignIn = await expectStatus('POST', '/api/auth/signin', 200, {
    body: { email: regularUserCredentials.email, password: regularUserCredentials.password },
  })
  assert.equal(promotedSignIn.user.role, 'admin', 'subsequent sign-in should return the promoted role')
  await expectStatus('GET', '/api/auth/me', 401)
  assert.equal((await expectStatus('GET', '/api/auth/me', 200, { token: promotedSignIn.token })).role, 'admin')
  await expectStatus('PUT', `/api/users/${String(admin._id)}`, 409, {
    body: { role: 'user', name: 'Must not be changed' }, token: adminToken,
  })
  const unchangedAdmin = await User.findById(admin._id)
  assert.equal(unchangedAdmin.role, 'admin')
  assert.equal(unchangedAdmin.name, 'Temporary API Test Admin')
  await expectStatus('PUT', `/api/users/${promotedId}`, 401, { body: { role: 'user' } })
  const demoted = await expectStatus('PUT', `/api/users/${promotedId}`, 200, { body: { role: 'user' }, token: adminToken })
  assert.equal(demoted.role, 'user')
  assert.equal((await User.findById(promotedId)).role, 'user', 'revocation must persist in MongoDB')
  assert.equal((await expectStatus('GET', '/api/auth/me', 200, { token: promotedSignIn.token })).role, 'user')
  await expectStatus('GET', '/api/users', 403, { token: promotedSignIn.token })
  await expectStatus('PUT', `/api/users/${promotedId}`, 403, { body: { role: 'admin' }, token: promotedSignIn.token })

  await expectStatus('POST', '/api/projects', 400, {
    body: { title: '', completionDate: 'bad', description: '' },
    token: adminToken,
  })
  await expectStatus('POST', '/api/qualifications', 401, {
    body: { title: 'Unauthorized qualification', completionDate: '2026', description: 'Should be blocked.' },
  })
  await expectStatus('POST', '/api/auth/signout', 200, { token: adminToken })

  console.info('All API integration checks passed.')
}

try {
  await runApiTests()
} catch (error) {
  console.error(`API integration tests failed: ${error.message}`)
  process.exitCode = 1
} finally {
  if (createdIds.contacts.length) await Contact.deleteMany({ _id: { $in: createdIds.contacts } })
  if (createdIds.projects.length) await Project.deleteMany({ _id: { $in: createdIds.projects } })
  if (createdIds.qualifications.length) await Qualification.deleteMany({ _id: { $in: createdIds.qualifications } })
  if (createdIds.experiences.length) await Experience.deleteMany({ _id: { $in: createdIds.experiences } })
  if (createdIds.skills.length) await Skill.deleteMany({ _id: { $in: createdIds.skills } })
  if (originalProfile) await Profile.replaceOne({ key: 'main' }, originalProfile)
  else if (mongoose.connection.readyState === 1) await Profile.deleteOne({ key: 'main' })
  if (createdIds.users.length) await User.deleteMany({ _id: { $in: createdIds.users } })
  if (server?.listener) await new Promise((resolve, reject) => server.listener.close((error) => error ? reject(error) : resolve()))
  await mongoose.disconnect()
}