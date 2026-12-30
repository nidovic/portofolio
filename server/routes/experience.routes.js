import express from 'express'
import { body, param } from 'express-validator'
import controller from '../controllers/experience.controller.js'
import { requireAdmin, requireAuth } from '../middleware/auth.js'
import { validateRequest } from '../middleware/validate.js'

const router = express.Router()
const rules = [
  body('title').optional().isString().trim().isLength({ min: 2, max: 180 }),
  body('employer').optional().isString().trim().isLength({ min: 1, max: 240 }),
  body('description').optional().isString().trim().isLength({ min: 3, max: 3000 }),
  body('startDate').optional().isString(),
  body('endDate').optional().isString(),
  body('sortOrder').optional().isInt({ min: 0 }).toInt(),
  body('highlights').optional().isArray(),
  body('highlights.*').optional().isString().isLength({ min: 1, max: 1000 }),
  body('highlightsFr').optional().isArray(),
  body('highlightsFr.*').optional().isString().isLength({ min: 1, max: 1000 }),
]
router.get('/', controller.list)
router.post('/', requireAuth, requireAdmin, rules, validateRequest, controller.create)
router.put('/:id', requireAuth, requireAdmin, param('id').isMongoId(), rules, validateRequest, controller.update)
router.delete('/:id', requireAuth, requireAdmin, param('id').isMongoId(), validateRequest, controller.remove)

export default router
