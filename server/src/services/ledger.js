import { check, dates, period, plus, zone, totals, today, money, label, postedDate } from './finance.js'
import Expense from '../models/Expense.js'
import Income from '../models/Income.js'
import { escapeRegex } from '../utils/securityUtils.js'
import { ConflictError, NotFoundError } from '../utils/errors.js'
import { createHash } from 'node:crypto'
import { checkAndAwardAchievements } from '../utils/achievements.js'
export const models = { expense: Expense, income: Income }
export const field = (k) => (k === 'expense' ? 'category' : 'source')
export const centSum = {
  $sum: { $toLong: { $round: [{ $multiply: [{ $toDecimal: '$amount' }, 100] }, 0] } },
}
export function query(userId, k, q) {
  const f = field(k),
    match = { userId, ...dates(q) }
  if (q.categories || q.paymentModes) {
    for (const [key, attr] of [
      ['categories', 'category'],
      ['paymentModes', 'paymentMode'],
    ])
      if (q[key]) {
        check(q[key].length <= 2000)
        match[attr] = { $in: q[key].split(',') }
      }
  }
  if (q[f]) match[f] = q[f]
  if (k === 'expense' && q.paymentMode) match.paymentMode = q.paymentMode
  if (q.minAmount || q.maxAmount) {
    match.amount = {}
    if (q.minAmount) match.amount.$gte = money(q.minAmount, true)
    if (q.maxAmount) match.amount.$lte = money(q.maxAmount, true)
    if (q.minAmount && q.maxAmount)
      check(match.amount.$gte <= match.amount.$lte, 'Invalid amount range')
  }
  if (q.tags) {
    check(q.tags.length < 512)
    match.tags = { $in: q.tags.split(',') }
  }
  if (q.q) {
    check(q.q.length <= 100, 'Search text too long')
    const re = new RegExp(escapeRegex(q.q), 'i')
    match.$or = [{ description: re }, { [f]: re }, ...(k === 'expense' ? [{ tags: re }] : [])]
  }
  return match
}
export function entry(user, k, b, old = {}) {
  const f = field(k)
  const data = {
    amount: money(b.amount ?? old.amount),
    [f]: label(user, k, b[f] ?? old[f], old[f]),
    description: b.description ?? old.description ?? '',
    isRecurring: b.isRecurring ?? old.isRecurring ?? false,
  }
  check(
    typeof data.description === 'string' &&
      data.description.length <= 500 &&
      typeof data.isRecurring === 'boolean',
    'Invalid description or recurring flag',
  )
  if (k === 'expense') {
    data.paymentMode = b.paymentMode ?? old.paymentMode ?? 'Cash'
    check(
      ['Cash', 'Card', 'UPI', 'Net Banking', 'Wallet', 'Other'].includes(data.paymentMode),
      'Invalid payment mode',
    )
    data.tags = b.tags ?? old.tags ?? []
    check(
      Array.isArray(data.tags) &&
        data.tags.length <= 20 &&
        data.tags.every((x) => typeof x === 'string' && x.length <= 64),
      'Invalid tags',
    )
  }
  return data
}
export async function create(user, k, b, id, automatic = false) {
  const Model = models[k],
    userId = user._id
  const payload = { ...entry(user, k, b), date: postedDate(b.date) }
  const digest = createHash('sha256').update(JSON.stringify(payload)).digest('hex')
  if (id)
    check(
      typeof id === 'string' &&
        /^[a-z0-9_-]{8,100}$/i.test(id) &&
        (automatic || !id.startsWith('due_')),
      'Invalid operation ID',
    )
  try {
    const data = await Model.create({ userId, ...payload, ...(id ? { operationId: id, digest } : {}) })
    if (k === 'expense') checkAndAwardAchievements(userId).catch(() => {})
    return data
  } catch (err) {
    if (err.code !== 11000 || !id) throw err
    const original = await Model.findOne({ userId, operationId: id }).select('+digest')
    if (!original || original.digest !== digest)
      throw new ConflictError('Operation already used for another entry')
    return original
  }
}
export async function change(user, k, id, b) {
  const row = await models[k].findOne({ _id: id, userId: user._id })
  if (!row) throw new NotFoundError()
  if (b.updatedAt && b.updatedAt !== row.updatedAt.toISOString())
    throw new ConflictError('Entry changed. Refresh before editing.')
  Object.assign(row, entry(user, k, b, row))
  if (b.date !== undefined) row.date = postedDate(b.date)
  return row.save()
}
export async function aggregate(userId, k, q) {
  const Model = models[k]
  const [out] = await Model.aggregate([
    { $match: query(userId, k, q) },
    {
      $facet: {
        byDay: [
          {
            $group: {
              _id: { $dateToString: { date: '$date', format: '%Y-%m-%d', timezone: zone } },
              total: centSum,
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
        ],
        groups: [
          { $group: { _id: '$' + field(k), total: centSum, count: { $sum: 1 } } },
          { $sort: { total: -1, _id: 1 } },
        ],
        recent: [
          { $sort: { date: -1, createdAt: -1, _id: -1 } },
          { $limit: 6 },
          {
            $project: {
              description: 1,
              date: 1,
              category: 1,
              source: 1,
              amount: 1,
              paymentMode: 1,
              createdAt: 1,
            },
          },
        ],
      },
    },
  ]).option({ maxTimeMS: 12000 })
  const rows = out.groups
  return {
    sum: rows.reduce((v, g) => v + g.total, 0),
    count: rows.reduce((v, g) => v + g.count, 0),
    groups: rows.map((g) => ({ name: g._id, total: g.total / 100, count: g.count })),
    byDay: new Map(out.byDay.map((d) => [d._id, d.total / 100])),
    recent: out.recent.map((r) => ({ ...r, kind: k })),
  }
}
export async function report(userId, month, clock = today()) {
  const p = period(month, clock)
  const filters = { startDate: p.start, endDate: p.end }
  const [e, i] = await Promise.all(['expense', 'income'].map((k) => aggregate(userId, k, filters)))
  const series = Array.from({ length: p.days }, (_, n) => {
    const date = plus(p.start, n)
    return { date, income: i.byDay.get(date) || 0, expenses: e.byDay.get(date) || 0 }
  })
  return {
    ...p,
    ...totals(i.sum, e.sum, p.days, e.count),
    expenseCount: e.count,
    incomeCount: i.count,
    categories: e.groups,
    sources: i.groups,
    series,
    recent: [...i.recent, ...e.recent]
      .sort((a, b) => b.date - a.date || b.createdAt - a.createdAt)
      .slice(0, 6),
  }
}
