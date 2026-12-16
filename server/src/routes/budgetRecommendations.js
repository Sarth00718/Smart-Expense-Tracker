import express from 'express'
import auth from '../middleware/auth.js'
import wrap from '../middleware/asyncHandler.js'
import { apiLimiter } from '../middleware/rateLimiter.js'
import { aggregate } from '../services/ledger.js'
import { period, plus } from '../services/finance.js'
const router = express.Router()
router.get(
  '/',
  apiLimiter,
  auth,
  wrap(async (req, res) => {
    const endDate = plus(period().start, -1)
    const first = new Date(period().start)
    first.setUTCMonth(first.getUTCMonth() - 3)
    const startDate = first.toISOString().slice(0, 10)
    const [expenses, income] = await Promise.all(
      ['expense', 'income'].map((k) => aggregate(req.userId, k, { startDate, endDate })),
    )
    const recommendations = expenses.groups.map(({ name, total, count }) => ({
      category: name,
      currentAverage: Math.round((total * 100) / 3) / 100,
      recommendedAmount: Math.ceil(total / 3),
      dataPoints: count,
      monthsAnalyzed: 3,
      confidence: count < 3 ? 'low' : 'medium',
      reasoning: 'Average across the last three complete months, rounded up to a whole rupee.',
    }))
    res.json({
      hasData: !!expenses.count,
      monthsAnalyzed: 3,
      totalRecommendedBudget: recommendations.reduce((a, g) => a + g.recommendedAmount, 0),
      avgMonthlyIncome: Math.round(income.sum / 3) / 100,
      recommendations,
      message: expenses.count
        ? 'Uses the previous three full months including inactive days.'
        : 'No spending in the previous three full months.',
    })
  }),
)
export default router
