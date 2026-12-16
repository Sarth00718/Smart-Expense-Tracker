import wrap from '../middleware/asyncHandler.js'
import { query, create, change, models, aggregate, field } from '../services/ledger.js'
import { check, period } from '../services/finance.js'
import { NotFoundError } from '../utils/errors.js'
export function ledger(k) {
  const Model = models[k],
    f = field(k),
    collection = k === 'expense' ? 'categories' : 'sources'
  return {
    list: wrap(async (req, res) => {
      const { page = '1', limit = '20', sort = 'newest' } = req.query
      check(
        /^[1-9]\d{0,5}$/.test(page) && /^[1-9]\d{0,2}$/.test(limit) && +limit <= 100,
        'Invalid page or limit',
      )
      const sorts = {
        newest: { date: -1, createdAt: -1 },
        oldest: { date: 1, createdAt: 1 },
        highest: { amount: -1 },
        lowest: { amount: 1 },
      }
      check(Object.hasOwn(sorts, sort), 'Invalid order')
      const match = query(req.userId, k, req.query)
      const [data, total] = await Promise.all([
        Model.find(match)
          .select('-receiptImage')
          .sort({ ...sorts[sort], _id: -1 })
          .skip((page - 1) * limit)
          .limit(+limit)
          .lean(),
        Model.countDocuments(match),
      ])
      res.json({
        data,
        pagination: { total, page: +page, limit: +limit, pages: Math.ceil(total / limit) },
      })
    }),
    add: wrap(async (req, res) =>
      res.status(201).json(await create(req.user, k, req.body, req.header('Idempotency-Key'))),
    ),
    edit: wrap(async (req, res) => res.json(await change(req.user, k, req.params.id, req.body))),
    remove: wrap(async (req, res) => {
      const row = await Model.findOneAndDelete({ userId: req.userId, _id: req.params.id })
      if (!row) throw new NotFoundError()
      res.json({ message: 'Entry deleted' })
    }),
    summary: wrap(async (req, res) => {
      const [a, m] = await Promise.all([
        aggregate(req.userId, k, req.query),
        aggregate(req.userId, k, { month: period().month }),
      ])
      res.json({
        [k === 'expense' ? 'total_expenses' : 'total_income']: a.sum / 100,
        this_month: m.sum / 100,
        [collection]: a.groups.map((g) => ({ [f]: g.name, total: g.total, count: g.count })),
      })
    }),
    labels: wrap(async (req, res) =>
      res.json({ [collection]: (await Model.distinct(f, { userId: req.userId })).sort() }),
    ),
  }
}
export const bulkRemove = (k) =>
  wrap(async (req, res) => {
    const { ids, confirm } = req.body
    check(
      confirm === true &&
        Array.isArray(ids) &&
        ids.length > 0 &&
        ids.length <= 100 &&
        ids.every((id) => typeof id === 'string' && /^[0-9a-f]{24}$/.test(id)),
    )
    const { deletedCount } = await models[k].deleteMany({ userId: req.userId, _id: { $in: ids } })
    res.json({ deletedCount })
  })
