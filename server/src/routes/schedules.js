import express from 'express'
import auth from '../middleware/auth.js'
import wrap from '../middleware/asyncHandler.js'
import { apiLimiter } from '../middleware/rateLimiter.js'
import { advance, preview } from '../services/schedules.js'
import { check, today } from '../services/finance.js'
import Schedule from '../models/Schedule.js'
import { NotFoundError } from '../utils/errors.js'
const router = express.Router()
router.use(apiLimiter, auth)
router.get(
  '/',
  wrap(async (req, res) =>
    res.json(await Schedule.find({ userId: req.userId }).sort({ next: 1 }).lean()),
  ),
)
router.post(
  '/preview',
  wrap(async (req, res) => res.json(preview(req.user, req.body))),
)
router.post(
  '/',
  wrap(async (req, res) => {
    check(req.body.confirm === true, 'Review and confirm this schedule')
    res.status(201).json(await Schedule.create(preview(req.user, req.body).plan))
  }),
)
router.patch(
  '/:id',
  wrap(async (req, res) => {
    const row = await Schedule.findOne({ userId: req.userId, _id: req.params.id })
    if (!row) throw new NotFoundError()
    const status = req.body.status
    check(
      row.status !== 'stopped' && ['active', 'paused', 'stopped'].includes(status),
      'Invalid schedule action',
    )
    if (status === 'active') {
      while (row.next < today()) row.next = advance(row)
      check(!row.end || row.next <= row.end, 'This schedule has ended')
    }
    row.status = status
    res.json(await row.save())
  }),
)
export default router
