import Schedule from '../models/Schedule.js'
import User from '../models/User.js'
import { plus, today, period, check, day } from './finance.js'
import { create, entry } from './ledger.js'
export function advance({ frequency, start, next }) {
  if (frequency === 'weekly') return plus(next, 7)
  const d = new Date(next)
  d.setUTCDate(1)
  d.setUTCMonth(d.getUTCMonth() + (frequency === 'monthly' ? 1 : 12))
  const m = d.toISOString().slice(0, 7)
  return m + '-' + [start.slice(-2), period(m).end.slice(-2)].sort()[0]
}
export function preview(user, b) {
  check(['expense', 'income'].includes(b.kind) && ['monthly', 'weekly', 'yearly'].includes(b.frequency))
  const start = day(b.start),
    end = b.end ? day(b.end) : null
  check(start >= today() && (!end || end >= start), 'Check the schedule dates')
  const template = entry(user, b.kind, b)
  const plan = {
    userId: user._id,
    frequency: b.frequency,
    kind: b.kind,
    start,
    end,
    next: start,
    template,
  }
  const upcoming = []
  for (
    let next = start;
    upcoming.length < 3 && (!end || next <= end);
    next = advance({ ...plan, next })
  )
    upcoming.push(next)
  return { plan, upcoming }
}
export async function runDue(now = today(), dryRun = true) {
  const result = { due: 0, processed: 0, failed: 0 }
  for await (const s of Schedule.find({ status: 'active', next: { $lte: now } })
    .sort({ next: 1 })
    .limit(500)
    .cursor()) {
    result.due++
    if (dryRun) continue
    try {
      const owner = await User.findById(s.userId)
      if (!owner || (s.end && s.next > s.end)) throw new Error('Invalid schedule')
      if (!(await Schedule.exists({ _id: s._id, status: 'active', __v: s.__v }))) continue
      await create(
        owner,
        s.kind,
        { ...s.template.toObject(), isRecurring: true, date: s.next },
        'due_' + s._id + '_' + s.next,
        true,
      )
      let next = advance(s)
      while (next <= now) next = advance({ frequency: s.frequency, start: s.start, next })
      s.next = next
      if (s.end && next > s.end) s.status = 'stopped'
      await s.save()
      result.processed++
    } catch {
      result.failed++
    }
  }
  return result
}
