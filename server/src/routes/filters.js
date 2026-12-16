import { dates, today, period, plus } from '../services/finance.js'
import { escapeRegex } from '../utils/securityUtils.js'
import { centSum } from '../services/ledger.js'
import express from 'express'
const router = express.Router()
import auth from '../middleware/auth.js'
import { apiLimiter } from '../middleware/rateLimiter.js'
import SavedFilter from '../models/SavedFilter.js'
import Expense from '../models/Expense.js'

router.use(apiLimiter)

/**
 * GET /api/filters
 * Get all saved filters for user
 */
router.get('/', auth, async (req, res) => {
  try {
    const filters = await SavedFilter.find({ userId: req.userId }).sort({ createdAt: -1 })
    res.json(filters)
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch filters' })
  }
})

/**
 * POST /api/filters
 * Create new saved filter
 */
router.post('/', auth, async (req, res) => {
  try {
    const { name, filters, isDefault } = req.body

    if (typeof name !== 'string' || !name.trim() || name.length > 80) {
      return res.status(400).json({ error: 'Filter name is required' })
    }

    // If setting as default, unset other defaults
    if (isDefault) {
      await SavedFilter.updateMany({ userId: req.userId }, { isDefault: false })
    }

    const savedFilter = new SavedFilter({
      userId: req.userId,
      name,
      filters,
      isDefault,
    })

    await savedFilter.save()

    res.status(201).json(savedFilter)
  } catch (error) {
    if (error.code === 11000) {
      return res.status(400).json({ error: 'Filter with this name already exists' })
    }

    res.status(500).json({ error: 'Failed to create filter' })
  }
})

/**
 * PUT /api/filters/:id
 * Update saved filter
 */
router.put('/:id', auth, async (req, res) => {
  try {
    const { name, filters, isDefault } = req.body

    const savedFilter = await SavedFilter.findOne({
      _id: req.params.id,
      userId: req.userId,
    })

    if (!savedFilter) {
      return res.status(404).json({ error: 'Filter not found' })
    }

    // If setting as default, unset other defaults
    if (isDefault && !savedFilter.isDefault) {
      await SavedFilter.updateMany(
        { userId: req.userId, _id: { $ne: req.params.id } },
        { isDefault: false },
      )
    }

    savedFilter.name = name || savedFilter.name
    savedFilter.filters = filters || savedFilter.filters
    savedFilter.isDefault = isDefault !== undefined ? isDefault : savedFilter.isDefault

    await savedFilter.save()

    res.json(savedFilter)
  } catch (error) {
    res.status(500).json({ error: 'Failed to update filter' })
  }
})

/**
 * DELETE /api/filters/:id
 * Delete saved filter
 */
router.delete('/:id', auth, async (req, res) => {
  try {
    const result = await SavedFilter.deleteOne({
      _id: req.params.id,
      userId: req.userId,
    })

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: 'Filter not found' })
    }

    res.json({ message: 'Filter deleted successfully' })
  } catch (error) {
    res.status(500).json({ error: 'Failed to delete filter' })
  }
})

/**
 * POST /api/filters/search
 * Advanced search with multiple criteria
 */
router.post('/search', auth, async (req, res) => {
  try {
    const {
      dateRange,
      amountRange,
      categories,
      paymentModes,
      tags,
      searchText,
      page = 1,
      limit = 50,
    } = req.body

    if (
      !Number.isInteger(limit) ||
      limit < 1 ||
      limit > 100 ||
      !Number.isInteger(page) ||
      page < 1 ||
      page > 100000 ||
      [categories, paymentModes, tags].some(
        (x) => x && (!Array.isArray(x) || x.length > 100 || x.some((t) => typeof t !== 'string')),
      ) ||
      (searchText && (typeof searchText !== 'string' || searchText.length > 100))
    )
      return res.status(400).json({ error: 'Invalid filters' })
    const query = {
      userId: req.userId,
      ...dates({ startDate: dateRange?.start?.slice(0, 10), endDate: dateRange?.end?.slice(0, 10) }),
    }
    // Amount range filter
    if (amountRange) {
      query.amount = {}
      if (amountRange.min !== undefined) query.amount.$gte = amountRange.min
      if (amountRange.max !== undefined) query.amount.$lte = amountRange.max
    }

    // Category filter
    if (categories && categories.length > 0) {
      query.category = { $in: categories }
    }

    // Payment mode filter
    if (paymentModes && paymentModes.length > 0) {
      query.paymentMode = { $in: paymentModes }
    }

    // Tags filter
    if (tags && tags.length > 0) {
      query.tags = { $in: tags }
    }

    // Text search
    if (searchText) {
      query.description = { $regex: escapeRegex(searchText), $options: 'i' }
    }

    // Execute query with pagination
    const skip = (page - 1) * limit
    const [expenses, total] = await Promise.all([
      Expense.find(query).sort({ date: -1, _id: -1 }).skip(skip).limit(limit),
      Expense.countDocuments(query),
    ])

    // Calculate aggregates
    const aggregates = await Expense.aggregate([
      { $match: query },
      {
        $group: {
          _id: null,
          totalAmount: centSum,
          avgAmount: { $avg: '$amount' },
          count: { $sum: 1 },
        },
      },
    ])

    const stats = aggregates[0] || { totalAmount: 0, avgAmount: 0, count: 0 }

    res.json({
      expenses,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit),
      },
      stats: {
        total: stats.totalAmount / 100,
        average: stats.avgAmount,
        count: stats.count,
      },
    })
  } catch (error) {
    res.status(500).json({ error: 'Search failed' })
  }
})

/**
 * GET /api/filters/quick/:preset
 * Quick filter presets
 */
router.get('/quick/:preset', auth, async (req, res, next) => {
  try {
    const current = today(),
      yesterday = plus(current, -1),
      month = period(),
      prior = period(plus(month.start, -1).slice(0, 7))
    const ranges = {
      today: [current, current],
      yesterday: [yesterday, yesterday],
      last7days: [plus(current, -6), current],
      last30days: [plus(current, -29), current],
      thisMonth: [month.start, current],
      lastMonth: [prior.start, prior.end],
    }
    if (!Object.hasOwn(ranges, req.params.preset))
      return res.status(400).json({ error: 'Invalid preset' })
    const [startDate, endDate] = ranges[req.params.preset]
    const match = { userId: req.userId, ...dates({ startDate, endDate }) }
    const [expenses, [summary]] = await Promise.all([
      Expense.find(match).sort({ date: -1, _id: -1 }).limit(500),
      Expense.aggregate([
        { $match: match },
        { $group: { _id: null, total: centSum, count: { $sum: 1 } } },
      ]),
    ])
    const count = summary?.count || 0,
      total = (summary?.total || 0) / 100
    res.json({
      expenses,
      stats: { total, count, average: count ? total / count : 0 },
      dateRange: { start: startDate, end: endDate },
    })
  } catch (err) {
    next(err)
  }
})
export default router
