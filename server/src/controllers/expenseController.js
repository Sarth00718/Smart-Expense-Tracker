import Expense from '../models/Expense.js'
import { ledger } from './ledgerController.js'
import wrap from '../middleware/asyncHandler.js'
import { query as filter } from '../services/ledger.js'
import { centSum } from '../services/ledger.js'
import { dates, check } from '../services/finance.js'
import { escapeRegex, isStringArray } from '../utils/securityUtils.js'
import { parseNaturalLanguageQuery } from '../utils/nlp.js'
export const {
  list: getAllExpenses,
  add: createExpense,
  edit: updateExpense,
  remove: deleteExpense,
  summary: getSummary,
  labels: getCategories,
} = ledger('expense')
export const deleteAllExpenses = wrap(async (req, res) => {
  check(req.body?.confirm === 'DELETE ALL EXPENSES', 'Explicit confirmation required')
  const { deletedCount } = await Expense.deleteMany({ userId: req.userId })
  res.json({ deletedCount })
})
export const filterExpenses = wrap(async (req, res) =>
  res.json(
    await Expense.find(filter(req.userId, 'expense', req.query))
      .sort({ date: -1, _id: -1 })
      .limit(500),
  ),
)
export const getRecentExpenses = wrap(async (req, res) => {
  const limit = +req.params.limit
  check(Number.isInteger(limit) && limit > 0 && limit <= 100)
  res.json(
    await Expense.find(filter(req.userId, 'expense', {}))
      .sort({ date: -1, createdAt: -1, _id: -1 })
      .limit(limit),
  )
})
export const searchExpenses = async (req, res) => {
  try {
    const { query } = req.body
    if (typeof query !== 'string' || !query || query.length > 250)
      return res.status(400).json({ error: 'Query is required' })

    const filters = parseNaturalLanguageQuery(query)
    const calendar = (d) =>
      d
        ? new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate())).toISOString().slice(0, 10)
        : undefined
    const params = {
      startDate: calendar(filters.startDate),
      endDate: calendar(filters.endDate),
      category: filters.category,
      minAmount: filters.minAmount,
      maxAmount: filters.maxAmount,
    }
    const dbQuery = { userId: req.userId, ...dates(params) }
    if (filters.category) dbQuery.category = filters.category
    if (filters.minAmount || filters.maxAmount)
      dbQuery.amount = {
        ...(filters.minAmount ? { $gte: filters.minAmount } : {}),
        ...(filters.maxAmount ? { $lte: filters.maxAmount } : {}),
      }
    if (filters.descriptionKeywords?.length > 0 && !filters.category) {
      if (!isStringArray(filters.descriptionKeywords)) {
        return res.status(400).json({ error: 'Invalid search keywords format' })
      }
      const escapedKeywords = filters.descriptionKeywords.map(escapeRegex)
      dbQuery.$or = escapedKeywords.map((kw) => ({
        $or: [
          { description: { $regex: kw, $options: 'i' } },
          { category: { $regex: kw, $options: 'i' } },
        ],
      }))
    }

    const [expenses, [stats]] = await Promise.all([
      Expense.find(dbQuery).sort({ date: -1, _id: -1 }).limit(500),
      Expense.aggregate([
        { $match: dbQuery },
        { $group: { _id: null, count: { $sum: 1 }, total: centSum } },
      ]),
    ])
    res.json({
      query,
      count: stats?.count || 0,
      total: (stats?.total || 0) / 100,
      results: expenses,
      params,
    })
  } catch (error) {
    res.status(500).json({ error: 'Search failed' })
  }
}
