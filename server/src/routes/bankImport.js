import express from 'express'
import { createHash } from 'node:crypto'
import auth from '../middleware/auth.js'
import wrap from '../middleware/asyncHandler.js'
import Expense from '../models/Expense.js'
import Income from '../models/Income.js'
import { check, money, postedDate } from '../services/finance.js'

const router = express.Router()

const VALID_MODES = new Set(['Cash', 'Card', 'UPI', 'Net Banking', 'Wallet', 'Other'])

function makeOperationId(userId, dateStr, type, amountNum, description) {
  const normalized = `${userId}|${dateStr}|${type}|${amountNum.toFixed(2)}|${description.trim().toLowerCase()}`
  return 'bank-' + createHash('sha256').update(normalized).digest('hex').slice(0, 32)
}

router.post(
  '/import',
  auth,
  wrap(async (req, res) => {
    const { entries } = req.body
    check(Array.isArray(entries) && entries.length > 0, 'Provide at least one statement row')
    check(entries.length <= 500, 'Import up to 500 rows at a time')

    let importedExpenses = 0
    let importedIncome = 0
    let skippedDuplicates = 0
    let invalidRows = 0

    for (const row of entries) {
      if (!row || typeof row !== 'object') {
        invalidRows++
        continue
      }

      const type = row.type === 'income' ? 'income' : 'expense'
      const description = String(row.description || '').trim().slice(0, 500)

      let dateObj
      let amountNum
      try {
        dateObj = postedDate(String(row.date || '').slice(0, 10))
        amountNum = money(row.amount)
      } catch {
        invalidRows++
        continue
      }

      const dateStr = dateObj.toISOString().slice(0, 10)
      const operationId = makeOperationId(req.userId, dateStr, type, amountNum, description)

      try {
        if (type === 'income') {
          await Income.create({
            userId: req.userId,
            date: dateObj,
            source: String(row.source || 'Bank Credit').trim().slice(0, 64) || 'Bank Credit',
            amount: amountNum,
            description,
            operationId,
          })
          importedIncome++
        } else {
          const mode = VALID_MODES.has(row.paymentMode) ? row.paymentMode : 'Net Banking'
          await Expense.create({
            userId: req.userId,
            date: dateObj,
            category: String(row.category || 'Other').trim().slice(0, 64) || 'Other',
            amount: amountNum,
            description,
            paymentMode: mode,
            tags: ['bank-import'],
            operationId,
          })
          importedExpenses++
        }
      } catch (err) {
        if (err?.code === 11000) {
          skippedDuplicates++
        } else {
          invalidRows++
        }
      }
    }

    res.status(201).json({
      importedExpenses,
      importedIncome,
      skippedDuplicates,
      invalidRows,
    })
  }),
)

export default router
