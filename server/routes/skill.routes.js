import { body, param } from 'express-validator'
import express from 'express'
import skillController from '../controllers/skill.controller.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validate.js'

const router = express.Router()
const skillRules = [
  body('slug').trim().matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).isLength({ max: 120 }),
  body('category').trim().matches(/^[a-z0-9]+(?:-[a-z0-9]+)*$/).isLength({ max: 80 }),
  body('categoryLabel').trim().isLength({ min: 1, max: 120 }),
  body('categoryLabelFr').trim().isLength({ min: 1, max: 120 }),
  body('name').trim().isLength({ min: 1, max: 100 }),
  body('sortOrder').optional().isInt({ min: 0 }).toInt(),
]
const idRule = param('id').isMongoId()

router.get('/', skillController.list)
router.post('/', requireAuth, requireAdmin, skillRules, validateRequest, skillController.create)
router.put('/:id', requireAuth, requireAdmin, idRule, skillRules, validateRequest, skillController.update)
router.delete('/:id', requireAuth, requireAdmin, idRule, validateRequest, skillController.remove)

export default router
