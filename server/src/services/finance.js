import { ValidationError } from '../utils/errors.js'
export const zone = 'Asia/Kolkata'
export function check(ok, message = 'Invalid input') {
  if (!ok) throw new ValidationError(message)
}
export function paise(raw, allowZero = false) {
  check(
    ['string', 'number'].includes(typeof raw) && /^\d{1,8}(?:\.\d{1,2})?$/.test(String(raw)),
    'Enter a valid INR amount with up to two decimal places',
  )
  const [whole, part = ''] = String(raw).split('.')
  const n = Number(whole) * 100 + Number(part.padEnd(2, '0'))
  check((allowZero || n > 0) && n <= 1000000000, 'Amount outside permitted range')
  return n
}
export const money = (v, allowZero = false) => paise(v, allowZero) / 100
export const stored = (v) => Math.round(Number(v) * 100)
export const today = (now = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now)
export function day(s) {
  check(
    typeof s === 'string' &&
      /^(19|20|21)\d{2}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().slice(0, 10) === s,
    'Invalid calendar date',
  )
  return s
}
export const plus = (d, n) => new Date(Date.parse(day(d)) + n * 86400000).toISOString().slice(0, 10)
export const midnight = (s) => new Date(day(s) + 'T00:00:00+05:30')
export function postedDate(s) {
  if (typeof s === 'string' && s.includes('T')) day(s.slice(0, 10))
  const d =
    typeof s === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(\.\d+)?Z$/.test(s) &&
    Number.isFinite(Date.parse(s))
      ? today(new Date(s))
      : day(s)
  check(d <= today(), 'Choose a posted date or create a schedule for future entries')
  return new Date(d)
}
export function period(month = today().slice(0, 7), now = today()) {
  const start = day(month + '-01')
  const end = new Date(Date.UTC(+month.slice(0, 4), +month.slice(5, 7), 0)).toISOString().slice(0, 10)
  const through = end < now ? end : now
  const days = Math.max(0, 1 + (Date.parse(through) - Date.parse(start)) / 86400000)
  return { month, start, end, through, days }
}
export function dates(q) {
  let { startDate, endDate } = q
  if (q.month) {
    const p = period(q.month)
    startDate = p.start
    endDate = p.end
  }
  if (startDate && endDate) check(startDate <= endDate, 'End precedes start')
  const upper = endDate ? day(endDate) : today()
  const date = { $lt: midnight(plus(upper > today() ? today() : upper, 1)) }
  if (startDate) date.$gte = midnight(startDate)
  return { date }
}
export function totals(i, e, days, count) {
  check(Number.isSafeInteger(i) && Number.isSafeInteger(e), 'Total out of range')
  return {
    income: i / 100,
    expenses: e / 100,
    net: (i - e) / 100,
    savingsRate: i ? Math.round(((i - e) * 10000) / i) / 100 : null,
    avgDaily: days ? Math.round(e / days) / 100 : null,
    avgTransaction: count ? Math.round(e / count) / 100 : null,
  }
}
export function label(user, kind, value, old) {
  check(
    typeof value === 'string' && value.trim() && value.length <= 64,
    'Choose a valid category or source',
  )
  if (value === old) return old
  const defaults =
    kind === 'expense'
      ? [
          'Food',
          'Travel',
          'Transport',
          'Shopping',
          'Bills',
          'Entertainment',
          'Healthcare',
          'Education',
          'Other',
        ]
      : ['Salary', 'Freelance', 'Investment', 'Business', 'Gift', 'Bonus', 'Rental', 'Other']
  const options = user.categories?.[kind]?.map((x) => x.value) ?? defaults
  const found = options.find((x) => x.toLowerCase() === value.trim().toLowerCase())
  check(found, 'Choose an active category or source from your account')
  return found
}
export function budgetStats(limit, used) {
  const a = stored(limit),
    b = stored(used)
  return {
    spent: b / 100,
    remaining: Math.max(0, a - b) / 100,
    over: Math.max(0, b - a) / 100,
    percentage: a ? Math.round((b * 1000) / a) / 10 : null,
    status: b > a ? 'over' : b === a ? 'at' : b * 5 >= a * 4 ? 'warning' : 'under',
  }
}
