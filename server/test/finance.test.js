import { test } from 'node:test'
import assert from 'node:assert/strict'
import { paise, totals, period, dates, today, budgetStats, day } from '../src/services/finance.js'
import { advance } from '../src/services/schedules.js'
import { goalView } from '../src/controllers/goalController.js'
import { cell } from '../src/routes/export.js'
import { parseReceiptText } from '../src/utils/ocr.js'
test('strict decimal parser', () => {
  for (const input of ['12xyz', '0.001', '1e2', '0', Infinity, NaN, null, {}, [], true, -1, '10000001'])
    assert.throws(() => paise(input))
  assert.equal(paise('10000000'), 1000000000)
})
test('paise, no income and overspending', () => {
  const e = paise('0.10') + paise('0.20')
  assert.equal(totals(0, e, 1, 2).net, -0.3)
  assert.equal(totals(0, e, 1, 2).savingsRate, null)
  assert.equal(totals(10, e, 1, 2).savingsRate, -200)
})
test('fixed clock for full and partial calendar months', () => {
  assert.equal(period('2024-02', '2024-03-01').days, 29)
  assert.equal(period('2024-02', '2024-02-11').days, 11)
  assert.throws(() => day('2025-02-29'))
  assert.equal(totals(1000000, 250000, 30, 25).avgDaily, 83.33)
})
test('Kolkata day boundaries', () => {
  const { date } = dates({ startDate: '2024-12-31', endDate: '2024-12-31' })
  assert.equal(date.$lt.toISOString(), '2024-12-31T18:30:00.000Z')
  assert.equal(today(new Date(+date.$lt - 1)), '2024-12-31')
  assert.equal(today(date.$lt), '2025-01-01')
})
test('limits use uncapped amounts', () => {
  assert.deepEqual(budgetStats(1000, 1250), {
    spent: 1250,
    remaining: 0,
    over: 250,
    percentage: 125,
    status: 'over',
  })
  assert.equal(budgetStats(1000, 1000).status, 'at')
  assert.equal(budgetStats(1000, 800).status, 'warning')
})
test('goal overfunding stays with its own goal', () => {
  assert.equal(goalView({ currentAmount: 130, targetAmount: 100 }).remaining, 0)
})
test('31st clamps then restores original day', () => {
  const schedule = { frequency: 'monthly', start: '2024-01-31', next: '2024-01-31' }
  schedule.next = advance(schedule)
  assert.equal(schedule.next, '2024-02-29')
  assert.equal(advance(schedule), '2024-03-31')
})
test('spreadsheet cells are quoted and formula prefixes escaped', () => {
  assert.equal(cell(' =1+1'), '"\' =1+1"')
  assert.equal(cell('A"B'), '"A""B"')
})
test('receipt text yields an editable draft', () =>
  assert.equal(parseReceiptText('RESTAURANT\nTOTAL 123.50', 'Food').category, 'Food'))

test('mocked Groq integration maps the provider response without a live request', async (t) => {
  const axios = (await import('axios')).default
  const { callGroq } = await import('../src/utils/aiService.js')
  t.mock.method(axios, 'post', async (_url, body) => {
    assert.equal(body.messages[1].content, 'synthetic question')
    return { data: { choices: [{ message: { content: 'Review your spending.' } }] } }
  })
  const before = process.env.GROQ_API_KEY
  try {
    process.env.GROQ_API_KEY = 'test-only'
    assert.equal((await callGroq('synthetic question', 'test')).text, 'Review your spending.')
  } finally {
    if (before == null) delete process.env.GROQ_API_KEY
    else process.env.GROQ_API_KEY = before
  }
})
