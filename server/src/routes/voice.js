import express from 'express'
const router = express.Router()
import auth from '../middleware/auth.js'
import { apiLimiter } from '../middleware/rateLimiter.js'
import { parseVoiceCommand } from '../utils/voiceParser.js'

router.use(apiLimiter)
import { createExpense } from '../controllers/expenseController.js'

/**
 * POST /api/voice/parse
 * Parse voice transcript to expense data
 */
router.post('/parse', auth, async (req, res) => {
  try {
    const { transcript } = req.body

    if (typeof transcript !== 'string' || !transcript || transcript.length > 500) {
      return res.status(400).json({ error: 'Transcript is required' })
    }

    // Parse the voice command
    const parsedData = parseVoiceCommand(transcript)

    res.json({
      success: true,
      data: parsedData,
      message: parsedData.needsReview
        ? 'Please review and confirm the details'
        : 'Expense parsed successfully',
    })
  } catch (error) {
    res.status(500).json({
      error: 'Failed to parse voice command',
    })
  }
})

/**
 * POST /api/voice/expense
 * Create expense from voice command (direct)
 */
router.post('/expense', auth, (req, res, next) =>
  req.body.confirm === true
    ? createExpense(req, res, next)
    : res.status(400).json({ error: 'Review and confirm the draft first' }),
)
export default router
