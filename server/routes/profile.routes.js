import { body } from 'express-validator'
import express from 'express'
import profileController from '../controllers/profile.controller.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validate.js'

const router = express.Router()
const localizedFields = ['title', 'location', 'summary', 'about']
const profileRules = [
  body('firstName').optional().trim().isLength({ min: 1, max: 80 }),
  body('lastName').optional().trim().isLength({ min: 1, max: 120 }),
  body('shortName').optional().trim().isLength({ min: 1, max: 80 }),
  body('initials').optional().trim().isLength({ min: 1, max: 8 }),
  body('phone').optional().trim().isLength({ max: 40 }),
  body('email').optional().isEmail().normalizeEmail(),
  body('githubUrl').optional({ values: 'falsy' }).isURL({ require_protocol: true }),
  body('avatarUrl').optional({ values: 'falsy' }).isURL({ require_protocol: true }),
  body('resumePath').optional().isString().isLength({ max: 2048 }),
  body('yearsExperience').optional().trim().isLength({ max: 40 }),
  body('applicationCount').optional().trim().isLength({ max: 40 }),
  ...localizedFields.flatMap((field) => ['en', 'fr'].map((language) => (
    body(`${field}.${language}`).optional().isString().trim().isLength({ max: field === 'summary' || field === 'about' ? 3000 : 240 })
  ))),
  ...['en', 'fr'].map((language) => body(`languages.${language}`).optional().isArray({ max: 10 })),
]

router.get('/', profileController.read)
router.put('/', requireAuth, requireAdmin, profileRules, validateRequest, profileController.update)

export default router
