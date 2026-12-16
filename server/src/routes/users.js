import Schedule from '../models/Schedule.js'
import authService from '../services/authService.js'
import express from 'express'
const router = express.Router()
import auth from '../middleware/auth.js'
import { apiLimiter } from '../middleware/rateLimiter.js'
import User from '../models/User.js'
import Expense from '../models/Expense.js'
import Budget from '../models/Budget.js'
import Goal from '../models/Goal.js'

router.use(apiLimiter)

/**
 * GET /api/users/profile/stats
 * Get user profile statistics
 */
router.get('/profile/stats', auth, async (req, res) => {
  try {
    const [expenseCount, budgetCount, goalCount] = await Promise.all([
      Expense.countDocuments({ userId: req.userId }),
      Budget.countDocuments({ userId: req.userId }),
      Goal.countDocuments({ userId: req.userId }),
    ])

    res.json({
      expenses: expenseCount,
      budgets: budgetCount,
      goals: goalCount,
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to get profile stats' })
  }
})

/**
 * PUT /api/users/profile
 * Update user profile
 */
router.put('/profile', auth, async (req, res) => {
  try {
    const { fullName, email, picture } = req.body

    // Validation
    if (typeof fullName !== 'string' || fullName.length > 80 || !fullName.trim()) {
      return res.status(400).json({ error: 'Full name is required' })
    }

    if (typeof email !== 'string' || email.length > 254 || !email.trim()) {
      return res.status(400).json({ error: 'Email is required' })
    }

    // Email validation
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
    if (!emailRegex.test(email)) {
      return res.status(400).json({ error: 'Invalid email format' })
    }

    const user = await User.findById(req.userId)

    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    // Check if email is being changed and if it's already taken
    if (email.toLowerCase() !== user.email.toLowerCase()) {
      if (user.firebaseUid)
        return res.status(400).json({ error: 'Manage your email with the sign-in provider' })
      const existingUser = await User.findOne({ email: email.toLowerCase() })
      if (existingUser) {
        return res.status(400).json({ error: 'Email already in use' })
      }
      user.email = email.toLowerCase()
    }

    // Update user fields
    user.fullName = fullName.trim()
    if (picture !== undefined) {
      if (
        typeof picture !== 'string' ||
        picture.length > 1500 ||
        (picture && !picture.startsWith('https://'))
      )
        return res.status(400).json({ error: 'Invalid picture URL' })
      user.picture = picture
    }

    await user.save({ validateBeforeSave: false })

    res.json({
      user: {
        id: user._id,
        email: user.email,
        fullName: user.fullName,
        picture: user.picture,
        createdAt: user.createdAt,
        lastLogin: user.lastLogin,
      },
      message: 'Profile updated successfully',
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update profile' })
  }
})

/**
 * GET /api/users/preferences
 * Get user preferences
 */
router.get('/preferences', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('preferences')

    res.json({
      preferences: user.preferences || {
        colorScheme: 'blue',
      },
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to get preferences' })
  }
})

/**
 * PATCH /api/users/preferences
 * Update user preferences
 */
router.patch('/preferences', auth, async (req, res) => {
  try {
    const { colorScheme } = req.body

    const user = await User.findById(req.userId)

    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    // Initialize preferences if not exists
    if (!user.preferences) {
      user.preferences = {}
    }

    // Update preferences
    if (colorScheme) {
      if (!['blue', 'green', 'purple', 'orange', 'pink'].includes(colorScheme)) {
        return res.status(400).json({ error: 'Invalid color scheme value' })
      }
      user.preferences.colorScheme = colorScheme
    }

    await user.save()

    res.json({
      preferences: user.preferences,
      message: 'Preferences updated successfully',
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update preferences' })
  }
})

/**
 * GET /api/users/categories
 * Get user custom categories
 */
router.get('/categories', auth, async (req, res) => {
  try {
    const user = await User.findById(req.userId).select('categories')
    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }
    res.json({
      categories: user.categories,
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to get categories' })
  }
})

/**
 * PUT /api/users/categories
 * Update user custom categories
 */
router.put('/categories', auth, async (req, res) => {
  try {
    const { expense, income } = req.body
    const user = await User.findById(req.userId)

    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    for (const a of [expense, income]) {
      if (!a) continue
      if (!Array.isArray(a) || !a.length || a.length > 100)
        return res.status(400).json({ error: 'Choose 1–100 categories' })
      const names = new Set()
      for (const c of a) {
        if (typeof c?.value !== 'string') return res.status(400).json({ error: 'Invalid category' })
        c.value = c.value.trim().normalize('NFC')
        if (
          !c.value ||
          c.value.length > 64 ||
          names.has(c.value.toLowerCase()) ||
          ['__proto__', 'constructor', 'prototype'].includes(c.value.toLowerCase())
        )
          return res.status(400).json({ error: 'Invalid or duplicate category' })
        names.add(c.value.toLowerCase())
        c.label = String(c.label || c.value).slice(0, 90)
      }
    }
    const active = await Schedule.find({ userId: req.userId, status: { $ne: 'stopped' } })
      .select('kind template')
      .lean()
    if (
      active.some((s) => {
        const list = s.kind === 'expense' ? expense : income
        return list && !list.some((c) => c.value === (s.template.category || s.template.source))
      })
    )
      return res
        .status(409)
        .json({ error: 'Stop the related recurring schedule before archiving this category.' })
    if (expense) user.categories.expense = expense
    if (income) user.categories.income = income

    await user.save()

    res.json({
      categories: user.categories,
      message: 'Categories updated successfully',
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to update categories' })
  }
})

/**
 * PUT /api/users/change-password
 * Change user password
 */
router.put('/change-password', auth, async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body

    // Validation
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ error: 'Current password and new password are required' })
    }

    try {
      authService.validatePassword(newPassword)
    } catch {
      return res.status(400).json({ error: 'Use 8+ characters with mixed case, a number and a symbol' })
    }
    if (typeof newPassword !== 'string' || Buffer.byteLength(newPassword) > 72) {
      return res.status(400).json({ error: 'Password must be at most 72 bytes' })
    }

    // Must explicitly select password since it's excluded by default
    const user = await User.findById(req.userId).select('+password')

    if (!user) {
      return res.status(404).json({ error: 'User not found' })
    }

    // Check if user has a password (not OAuth-only user)
    if (!user.password) {
      return res.status(400).json({ error: 'Cannot change password for OAuth-only accounts' })
    }

    // Verify current password
    const isMatch = await user.comparePassword(currentPassword)
    if (!isMatch) {
      return res.status(400).json({ error: 'Current password is incorrect' })
    }

    // Update password
    user.password = newPassword
    user.passwordChangedAt = new Date()
    await user.save()

    res.json({
      message: 'Password changed successfully',
    })
  } catch (error) {
    res.status(500).json({ error: 'Failed to change password' })
  }
})

router.get('/sessions', auth, (req, res) =>
  res.json({ sessions: [{ id: 'current', current: true, browser: req.get('user-agent') }], total: 1 }),
)
router.delete('/sessions/:sessionId', auth, (_req, res) =>
  res.status(409).json({ error: 'Use sign out on this device. Remote revocation unavailable.' }),
)
export default router
