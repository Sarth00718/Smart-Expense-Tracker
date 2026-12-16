import express from 'express'
import PDFDocument from 'pdfkit'
import { fileURLToPath } from 'node:url'
import auth from '../middleware/auth.js'
import wrap from '../middleware/asyncHandler.js'
import { apiLimiter } from '../middleware/rateLimiter.js'
import { query, models } from '../services/ledger.js'
import { totals, today, stored, check, period } from '../services/finance.js'
import Budget from '../models/Budget.js'
import Goal from '../models/Goal.js'
const router = express.Router()
export function cell(s) {
  const v = String(s ?? '')
  return '"' + (/^\s*[=+@-]|^[\t\r\n]/.test(v) ? "'" : '') + v.replaceAll('"', '""') + '"'
}
export const download = wrap(async (req, res) => {
  const q = req.query
  const kind = { '/expenses': 'expense', '/income': 'income' }[req.path] || q.kind
  check(!kind || ['expense', 'income'].includes(kind))
  const [expenses, income] = await Promise.all(
    ['expense', 'income'].map((k) =>
      kind && kind !== k
        ? []
        : models[k]
            .find(query(req.userId, k, q))
            .select('date amount description paymentMode category source tags isRecurring')
            .sort({ date: -1, createdAt: -1, _id: -1 })
            .limit(10001)
            .lean(),
    ),
  )
  check(
    expenses.length + income.length <= 10000,
    'Limit is 10,000 transactions. Select a shorter date range.',
  )
  const sum = (rows) => rows.reduce((a, x) => a + stored(x.amount), 0)
  const summary = totals(
    sum(income),
    sum(expenses),
    q.month ? period(q.month).days : 0,
    expenses.length,
  )
  const range = q.month || [q.startDate || 'First entry', q.endDate || today()].join(' to ')
  const rows = [...expenses, ...income]
    .sort((a, b) => b.date - a.date)
    .map((x) => [
      today(x.date),
      x.category ? 'Expense' : 'Income',
      x.category || x.source,
      x.amount,
      x.paymentMode || '',
      x.description || '',
    ])
  if (req.path === '/all') {
    const extra = kind
      ? {}
      : {
          budgets: await Budget.find({ userId: req.userId }).select('category monthlyBudget').lean(),
          goals: await Goal.find({ userId: req.userId })
            .select('name targetAmount currentAmount deadline')
            .lean(),
        }
    return res.attachment('financial-data.json').json({ range, summary, expenses, income, ...extra })
  }
  if (req.path.endsWith('pdf')) {
    const pdf = new PDFDocument({ size: 'A4', margin: 44 })
    res.attachment('statement.pdf')
    pdf.pipe(res)
    pdf.font(fileURLToPath(new URL('../fonts/DejaVuSans.ttf', import.meta.url)))
    const fmt = (n) => '₹' + n.toLocaleString('en-IN', { minimumFractionDigits: 2 })
    const head = () => {
      pdf
        .fillColor('#106759')
        .fontSize(15)
        .text('Smart Expense Tracker   /   ' + range)
        .moveDown(0.6)
      pdf
        .fontSize(10)
        .text(
          'Income ' +
            fmt(summary.income) +
            '     Expenses ' +
            fmt(summary.expenses) +
            '     Net ' +
            fmt(summary.net),
        )
        .moveDown()
        .fillColor('#202c37')
    }
    head()
    for (const [date, type, name, amount, mode, note] of rows) {
      if (pdf.y > 744) {
        pdf.addPage()
        head()
      }
      pdf
        .fontSize(9)
        .text([date, type, name, mode, fmt(amount)].filter(Boolean).join('   ·   '), {
          width: 500,
          height: 14,
          ellipsis: true,
        })
      pdf
        .fillColor('#53646e')
        .text(note || '—', { width: 490, height: 14, ellipsis: true })
        .moveDown(0.75)
        .fillColor('#202c37')
    }
    pdf.end()
    return
  }
  res
    .attachment('transactions.csv')
    .type('text/csv')
    .send(
      '\uFEFFDate,Type,Category or source,Amount INR,Payment,Description\r\n' +
        rows.map((row) => row.map(cell).join(',')).join('\r\n'),
    )
})
router.use(apiLimiter, auth)
router.get(['/all', '/expenses', '/income', '/all-csv', '/comprehensive-pdf'], download)
export default router
