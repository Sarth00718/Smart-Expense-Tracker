import Budget from '../models/Budget.js'
import wrap from '../middleware/asyncHandler.js'
import { budgetStats, money, label, period } from '../services/finance.js'
import { aggregate } from '../services/ledger.js'
import { NotFoundError } from '../utils/errors.js'
export const getAllBudgets = wrap(async (req, res) => {
  const { month } = period(req.query.month)
  const [list, expenses] = await Promise.all([
    Budget.find({ userId: req.userId }).lean(),
    aggregate(req.userId, 'expense', { month }),
  ])
  const map = new Map(expenses.groups.map((g) => [g.name, g.total]))
  res.json({
    month,
    budgets: list
      .map(({ _id, category, monthlyBudget }) => ({
        _id,
        category,
        budget: monthlyBudget,
        ...budgetStats(monthlyBudget, map.get(category) || 0),
      }))
      .sort((a, b) => b.percentage - a.percentage),
  })
})
export const createBudget = wrap(async (req, res) => {
  const category = label(req.user, 'expense', req.body.category)
  res.json(
    await Budget.findOneAndUpdate(
      { userId: req.userId, category },
      { monthlyBudget: money(req.body.monthlyBudget) },
      { new: true, upsert: true, runValidators: true },
    ),
  )
})
export const deleteBudget = wrap(async (req, res) => {
  if (!(await Budget.findOneAndDelete({ userId: req.userId, category: req.params.category })))
    throw new NotFoundError()
  res.json({ message: 'Budget removed' })
})
