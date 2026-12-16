import { dates, period, today, plus } from '../services/finance.js'
import Achievement from '../models/Achievement.js'
import Expense from '../models/Expense.js'
import Budget from '../models/Budget.js'
import Goal from '../models/Goal.js'

const BADGE_INFO = {
  first_expense: { title: 'First Step', icon: '🎯', description: 'Added your first expense' },
  expense_master: { title: 'Expense Master', icon: '📊', description: 'Added 50+ expenses' },
  category_explorer: { title: 'Category Explorer', icon: '🗂️', description: 'Used 5+ categories' },
  goal_achiever: { title: 'Goal Achiever', icon: '🎖️', description: 'Completed a savings goal' },
  budget_master: { title: 'Budget Master', icon: '💰', description: 'Stayed under all budgets' },
  super_saver: { title: 'Super Saver', icon: '🏆', description: 'Saved 20%+ of income' },
  tracking_streak_7: {
    title: '7-Day Tracking Streak',
    icon: '🔥',
    description: 'Tracked expenses for 7 days',
  },
  receipt_pro: { title: 'Receipt Pro', icon: '📸', description: 'Scanned 5+ receipts' },
}

export function getBadgeInfo(badgeName) {
  return BADGE_INFO[badgeName] || { title: badgeName, icon: '🏅', description: 'Achievement earned' }
}

export async function checkAndAwardAchievements(userId) {
  const newAchievements = []

  try {
    const existing = await Achievement.find({ userId })
    const existingBadges = existing.map((a) => a.badgeName)

    const expenseCount = await Expense.countDocuments({ userId })

    if (expenseCount >= 1 && !existingBadges.includes('first_expense')) {
      await awardBadge(userId, 'first_expense', 'milestone')
      newAchievements.push('first_expense')
    }

    if (expenseCount >= 50 && !existingBadges.includes('expense_master')) {
      await awardBadge(userId, 'expense_master', 'milestone')
      newAchievements.push('expense_master')
    }

    const categories = await Expense.distinct('category', { userId })
    if (categories.length >= 5 && !existingBadges.includes('category_explorer')) {
      await awardBadge(userId, 'category_explorer', 'milestone')
      newAchievements.push('category_explorer')
    }

    const completedGoals = await Goal.countDocuments({
      userId,
      $expr: { $gte: ['$currentAmount', '$targetAmount'] },
    })
    if (completedGoals >= 1 && !existingBadges.includes('goal_achiever')) {
      await awardBadge(userId, 'goal_achiever', 'milestone')
      newAchievements.push('goal_achiever')
    }

    const budgets = await Budget.find({ userId })
    if (budgets.length >= 3 && !existingBadges.includes('budget_master')) {
      const totals = await Expense.aggregate([
        { $match: { userId, ...dates({ month: period().month }) } },
        {
          $group: { _id: '$category', sum: { $sum: { $round: [{ $multiply: ['$amount', 100] }, 0] } } },
        },
      ])
      const spend = new Map(totals.map((t) => [t._id, t.sum]))
      const allUnderBudget = budgets.every(
        (b) => (spend.get(b.category) || 0) <= Math.round(b.monthlyBudget * 100),
      )
      if (allUnderBudget) {
        await awardBadge(userId, 'budget_master', 'achievement')
        newAchievements.push('budget_master')
      }
    }

    if (!existingBadges.includes('tracking_streak_7')) {
      const recentExpenses = await Expense.find({ userId }).sort({ date: -1 }).limit(30)
      const uniqueDates = new Set(recentExpenses.map((e) => today(e.date)))
      if (
        [...uniqueDates].some((d) =>
          Array.from({ length: 7 }, (_, i) => plus(d, -i)).every((x) => uniqueDates.has(x)),
        )
      ) {
        await awardBadge(userId, 'tracking_streak_7', 'streak')
        newAchievements.push('tracking_streak_7')
      }
    }
  } catch {
    console.error('Badge processing unavailable')
  }

  return newAchievements
}

async function awardBadge(userId, badgeName, badgeType) {
  try {
    await new Achievement({ userId, badgeName, badgeType }).save()
  } catch (error) {
    if (error.code !== 11000) throw error
  }
}
