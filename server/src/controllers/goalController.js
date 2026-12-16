import Goal from '../models/Goal.js'
import wrap from '../middleware/asyncHandler.js'
import { check, money, day, stored, today } from '../services/finance.js'
import { NotFoundError, ConflictError } from '../utils/errors.js'
function values(b) {
  const v = {}
  if (b.name !== undefined) {
    check(typeof b.name === 'string' && b.name.trim() && b.name.length <= 80, 'Enter a goal name')
    v.name = b.name.trim()
  }
  if (b.targetAmount !== undefined) v.targetAmount = money(b.targetAmount)
  if (b.currentAmount !== undefined) v.currentAmount = money(b.currentAmount, true)
  if (b.deadline !== undefined) v.deadline = b.deadline ? new Date(day(b.deadline.slice(0, 10))) : null
  return v
}
export function goalView(g) {
  const target = stored(g.targetAmount),
    current = stored(g.currentAmount),
    remaining = Math.max(0, target - current) / 100
  const daysLeft = g.deadline
    ? Math.max(0, Math.ceil((g.deadline - new Date(today())) / 86400000))
    : null
  return {
    id: g._id,
    name: g.name,
    deadline: g.deadline,
    daysLeft,
    neededPerDay: daysLeft ? Math.ceil((remaining * 100) / daysLeft) / 100 : 0,
    target: target / 100,
    current: current / 100,
    remaining,
    percentage: target ? Math.round((current * 1000) / target) / 10 : 0,
    contributions: g.contributions || [],
    updatedAt: g.updatedAt,
  }
}
const all = async (req) =>
  (await Goal.find({ userId: req.userId }).sort({ createdAt: -1 }).lean()).map(goalView)
export const getAllGoals = wrap(async (req, res) => res.json({ goals: await all(req) }))
export const createGoal = wrap(async (req, res) =>
  res.status(201).json(await Goal.create({ userId: req.userId, ...values(req.body) })),
)
const find = (req) => ({ _id: req.params.id, userId: req.userId })
export const updateGoal = wrap(async (req, res) => {
  const g = await Goal.findOne(find(req))
  if (!g) throw new NotFoundError()
  if (req.body.updatedAt && g.updatedAt.toISOString() !== req.body.updatedAt)
    throw new ConflictError('Goal changed. Refresh and try again.')
  if (req.body.currentAmount !== undefined && g.contributions.length)
    check(req.body.updatedAt, 'Refresh this goal before changing the balance')
  Object.assign(g, values(req.body))
  res.json(await g.save())
})
export const contribute = wrap(async (req, res) => {
  const amount = money(req.body.amount)
  const goal = await Goal.findOneAndUpdate(
    find(req),
    [
      {
        $set: {
          currentAmount: {
            $divide: [
              { $add: [{ $round: [{ $multiply: ['$currentAmount', 100] }, 0] }, stored(amount)] },
              100,
            ],
          },
          contributions: {
            $concatArrays: [{ $ifNull: ['$contributions', []] }, [{ amount, date: new Date() }]],
          },
          __v: { $add: [{ $ifNull: ['$__v', 0] }, 1] },
        },
      },
    ],
    { new: true },
  )
  if (!goal) throw new NotFoundError()
  res.json(goalView(goal))
})
export const deleteGoal = wrap(async (req, res) => {
  if (!(await Goal.findOneAndDelete(find(req)))) throw new NotFoundError()
  res.json({ message: 'Goal deleted' })
})
export const getStats = wrap(async (req, res) => {
  const rows = await all(req),
    sum = (f) => rows.reduce((a, r) => a + stored(r[f]), 0) / 100
  const target = sum('target'),
    current = sum('current')
  res.json({
    total_goals: rows.length,
    completed_goals: rows.filter((g) => !g.remaining).length,
    total_target: target,
    total_current: current,
    remaining_amount: sum('remaining'),
    overall_percentage: target ? Math.round((current * 100) / target) : 0,
  })
})
