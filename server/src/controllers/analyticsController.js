import { period, dates, plus, today, zone, check } from '../services/finance.js'
import { report, centSum } from '../services/ledger.js'
import wrap from '../middleware/asyncHandler.js'
export const getPeriod = wrap(async (req, res) => {
  const p = period(req.query.month)
  const [current, prior] = await Promise.all([
    report(req.userId, p.month),
    report(req.userId, plus(p.start, -1).slice(0, 7)),
  ])
  const { income, expenses, net, month } = prior
  res.json({ ...current, previous: { income, expenses, net, month } })
})
import Expense from '../models/Expense.js'
import Income from '../models/Income.js'
import Budget from '../models/Budget.js'
import Goal from '../models/Goal.js'
import Achievement from '../models/Achievement.js'
import {
  calculateSpendingScore,
  detectBehavioralPatterns,
  predictFutureExpenses,
  getHeatmapData,
} from '../utils/analytics.js'

export const getDashboard = async (req, res) => {
  try {
    const now = new Date(),
      current = dates({ month: period().month }),
      posted = dates({})
    const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000)

    const [
      totalExpensesResult,
      totalIncomeResult,
      monthExpensesResult,
      monthIncomeResult,
      categories,
      recentExpenseCount,
      recentIncomeCount,
      budgetCount,
      goalsCount,
      achievementsCount,
      categoryAgg,
    ] = await Promise.all([
      Expense.aggregate([
        { $match: { userId: req.userId, ...posted } },
        { $group: { _id: null, total: centSum, count: { $sum: 1 } } },
      ]),
      Income.aggregate([
        { $match: { userId: req.userId, ...posted } },
        { $group: { _id: null, total: centSum, count: { $sum: 1 } } },
      ]),
      Expense.aggregate([
        { $match: { userId: req.userId, ...current } },
        { $group: { _id: null, total: centSum, count: { $sum: 1 } } },
      ]),
      Income.aggregate([
        { $match: { userId: req.userId, ...current } },
        { $group: { _id: null, total: centSum, count: { $sum: 1 } } },
      ]),
      Expense.distinct('category', { userId: req.userId, ...posted }),
      Expense.countDocuments({ userId: req.userId, date: { $gte: sevenDaysAgo, ...posted.date } }),
      Income.countDocuments({ userId: req.userId, date: { $gte: sevenDaysAgo, ...posted.date } }),
      Budget.countDocuments({ userId: req.userId }),
      Goal.countDocuments({ userId: req.userId }),
      Achievement.countDocuments({ userId: req.userId }),
      Expense.aggregate([
        { $match: { userId: req.userId, ...posted } },
        { $group: { _id: '$category', total: centSum } },
        { $sort: { total: -1 } },
      ]),
    ])

    const totalExpenses = totalExpensesResult[0]?.total / 100 || 0
    const totalIncome = totalIncomeResult[0]?.total / 100 || 0
    const monthExpenses = monthExpensesResult[0]?.total / 100 || 0
    const monthIncome = monthIncomeResult[0]?.total / 100 || 0

    const categoryBreakdown = Object.fromEntries(
      categoryAgg.map(({ _id, total }) => [_id, total / 100]),
    )
    const topCategories = categoryAgg.slice(0, 5).map(({ _id, total }) => ({
      category: _id,
      total: total / 100,
      percentage: totalExpenses > 0 ? Math.round((total / 100 / totalExpenses) * 1000) / 10 : 0,
    }))

    const savingsRate =
      totalIncome > 0 ? Math.round(((totalIncome - totalExpenses) / totalIncome) * 1000) / 10 : 0

    res.json({
      totalExpenses: Math.round(totalExpenses * 100) / 100,
      totalIncome: Math.round(totalIncome * 100) / 100,
      netBalance: Math.round((totalIncome - totalExpenses) * 100) / 100,
      totalExpenses: Math.round(totalExpenses * 100) / 100,
      totalIncome: Math.round(totalIncome * 100) / 100,
      netBalance: Math.round((totalIncome - totalExpenses) * 100) / 100,
      savingsRate,
      monthExpenses: Math.round(monthExpenses * 100) / 100,
      monthIncome: Math.round(monthIncome * 100) / 100,
      monthNetBalance: Math.round((monthIncome - monthExpenses) * 100) / 100,
      monthExpenses: Math.round(monthExpenses * 100) / 100,
      monthIncome: Math.round(monthIncome * 100) / 100,
      monthNetBalance: Math.round((monthIncome - monthExpenses) * 100) / 100,
      categoryBreakdown,
      topCategories,
      categoryCount: categories.length,
      categoryCount: categories.length,
      recentExpenseCount,
      recentIncomeCount,
      budgetCount,
      goalsCount,
      achievementsCount,
      totalExpenseCount: totalExpensesResult[0]?.count || 0,
      totalIncomeCount: totalIncomeResult[0]?.count || 0,
      totalIncomeCount: totalIncomeResult[0]?.count || 0,
      monthExpenseCount: monthExpensesResult[0]?.count || 0,
      monthIncomeCount: monthIncomeResult[0]?.count || 0,
      monthIncomeCount: monthIncomeResult[0]?.count || 0,
      calculatedAt: new Date().toISOString(),
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch dashboard stats' })
  }
}

export const getTrend = wrap(async (req, res) => {
  const count = Number(req.query.months || 6)
  check([3, 6, 12].includes(count), 'Choose a range of 3, 6 or 12 months')
  const p = period(req.query.month),
    first = new Date(p.start)
  first.setUTCMonth(first.getUTCMonth() - count + 1)
  const match = {
    userId: req.userId,
    ...dates({ startDate: first.toISOString().slice(0, 10), endDate: p.end }),
  }
  const [e, i] = await Promise.all(
    [Expense, Income].map(async (Model) => {
      const rows = await Model.aggregate([
        { $match: match },
        {
          $group: {
            _id: { $dateToString: { date: '$date', format: '%Y-%m', timezone: zone } },
            total: centSum,
          },
        },
      ])
      return new Map(rows.map((r) => [r._id, r.total]))
    }),
  )
  const series = Array.from({ length: count }, () => {
    const month = first.toISOString().slice(0, 7)
    first.setUTCMonth(first.getUTCMonth() + 1)
    return {
      month,
      income: (i.get(month) || 0) / 100,
      expenses: (e.get(month) || 0) / 100,
      net: ((i.get(month) || 0) - (e.get(month) || 0)) / 100,
    }
  })
  res.json({ series })
})
export const getHeatmap = wrap(async (req, res) => {
  const year = Number(req.query.year || today().slice(0, 4)),
    month = Number(req.query.month || today().slice(5, 7))
  const p = await report(req.userId, year + '-' + String(month).padStart(2, '0'))
  res.json(
    getHeatmapData(
      p.series.map((x) => ({ date: new Date(x.date), amount: x.expenses })),
      year,
      month,
    ),
  )
})
export const getPatterns = async (req, res) => {
  try {
    const threeMonthsAgo = new Date()
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3)
    const expenses = await Expense.find({
      userId: req.userId,
      date: { $gte: threeMonthsAgo, ...dates({}).date },
    })
      .select('date amount category paymentMode')
      .sort({ date: -1 })
      .limit(200)
      .lean()
    res.json({ patterns: detectBehavioralPatterns(expenses) })
  } catch (error) {
    res.status(500).json({ error: 'Failed to detect patterns' })
  }
}

export const getPredictions = async (req, res) => {
  try {
    const months = Math.max(1, Math.min(12, parseInt(req.query.months) || 3))
    const sixMonthsAgo = new Date()
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6)
    const expenses = await Expense.find({
      userId: req.userId,
      date: { $gte: sixMonthsAgo, ...dates({}).date },
    })
      .select('date amount category')
      .sort({ date: 1 })
      .lean()
    res.json({ predictions: predictFutureExpenses(expenses, months) })
  } catch (error) {
    res.status(500).json({ error: 'Failed to generate predictions' })
  }
}

export const getScore = async (req, res) => {
  try {
    const threeMonthsAgo = new Date()
    threeMonthsAgo.setMonth(threeMonthsAgo.getMonth() - 3)
    const expenses = await Expense.find({
      userId: req.userId,
      date: { $gte: threeMonthsAgo, ...dates({}).date },
    })
      .select('date amount category')
      .lean()

    const score = calculateSpendingScore(expenses)

    if (score === null) {
      return res.json({
        score: null,
        rating: 'No Data Yet',
        color: '#94a3b8',
        maxScore: 100,
        message: 'Start tracking expenses to see your financial health score',
      })
    }

    let rating, color
    if (score >= 80) {
      rating = 'Excellent'
      color = '#10b981'
    } else if (score >= 60) {
      rating = 'Good'
      color = '#3b82f6'
    } else if (score >= 40) {
      rating = 'Fair'
      color = '#f59e0b'
    } else {
      rating = 'Needs Improvement'
      color = '#ef4444'
    }

    res.json({ score, rating, color, maxScore: 100 })
  } catch (error) {
    res.status(500).json({ error: 'Could not calculate score' })
  }
}
