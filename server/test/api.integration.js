import { test, before, after } from 'node:test'
import assert from 'node:assert/strict'
import { spawn } from 'node:child_process'
import mongoose from 'mongoose'
import { randomUUID } from 'node:crypto'
import { today } from '../src/services/finance.js'
import { runDue } from '../src/services/schedules.js'
import { models } from '../src/services/ledger.js'
const port = Number(process.env.TEST_MONGO_PORT || 27071)
assert.ok(Number.isInteger(port) && port >= 1024 && port <= 65535)
const uri = 'mongodb://127.0.0.1:' + port + '/tracker_test_' + randomUUID().replaceAll('-', '')
const base = 'http://127.0.0.1:5091/api/'
let child, a, b
async function request(path, token, body, method = body ? 'POST' : 'GET', status = 200, id) {
  const r = await fetch(base + path, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(token ? { Authorization: 'Bearer ' + token } : {}),
      ...(id ? { 'Idempotency-Key': id } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  assert.equal(r.status, status, path + ' HTTP ' + r.status)
  if (r.headers.get('content-type').includes('application/json')) return r.json()
  return Buffer.from(await r.arrayBuffer())
}
const post = (path, body, token = a, id) => request(path, token, body, 'POST', 201, id)
const get = (path, token = a) => request(path, token)
before(async () => {
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 4000 })
  await Promise.all(Object.values(models).map((m) => m.init()))
  child = spawn(process.execPath, ['src/server.js'], {
    env: {
      PATH: process.env.PATH,
      NODE_ENV: 'test',
      PORT: '5091',
      MONGODB_URI: uri,
      JWT_SECRET: randomUUID(),
      GROQ_API_KEY: '',
      FIREBASE_PROJECT_ID: '',
      DOTENV_CONFIG_PATH: '/dev/null',
    },
    stdio: 'inherit',
  })
  for (let i = 0; i < 70; i++) {
    try {
      if ((await fetch(base + 'health')).ok) break
    } catch {
      /* starting */
    }
    await new Promise((r) => setTimeout(r, 100))
  }
  const account = async (name) =>
    (
      await post('auth/register', {
        fullName: name,
        email: name + '@example.test',
        password: 'Tests!12345',
      })
    ).data.token
  a = await account('testa')
  b = await account('testb')
})
after(async () => {
  child?.kill()
  if (mongoose.connection.name === uri.split('/').pop()) await mongoose.connection.dropDatabase()
  await mongoose.disconnect()
})
const exp = { date: '2024-04-30', category: 'Food', amount: 100 }
test('25 entries across two pages reconcile to the full month', async () => {
  await post('income', { date: '2024-04-01', source: 'Salary', amount: 10000 })
  for (let i = 0; i < 25; i++)
    await post('expenses', { ...exp, description: i === 0 ? '=SUM(1)' : 'Lunch' })
  await post('expenses', { ...exp, date: '2024-05-01', amount: 7 })
  const p = await get('analytics/period?month=2024-04')
  assert.deepEqual(
    [p.expenses, p.income, p.net, p.savingsRate, p.avgDaily, p.avgTransaction],
    [2500, 10000, 7500, 75, 83.33, 100],
  )
  assert.equal(p.series.length, 30)
  assert.equal(p.series[29].expenses, 2500)
  const pages = await Promise.all([1, 2].map((n) => get('expenses?month=2024-04&page=' + n)))
  assert.deepEqual(
    pages.map((v) => v.data.length),
    [20, 5],
  )
  assert.equal(new Set(pages.flatMap((v) => v.data.map((x) => x._id))).size, 25)
  assert.equal((await get('expenses/summary?month=2024-04')).total_expenses, 2500)
  const dash = await get('analytics/dashboard')
  assert.equal(dash.totalIncome, 10000)
  assert.equal(dash.totalExpenses, 2507)
  const map = await get('analytics/heatmap?year=2024&month=4')
  assert.equal(map.maxAmount, 2500)
})
test('exports cover all matching rows and PDF is valid', async () => {
  const data = await get('export/all?month=2024-04')
  assert.equal(data.expenses.length, 25)
  assert.equal(data.summary.net, 7500)
  const csv = (await get('export/all-csv?month=2024-04')).toString()
  assert.equal(csv.split('\r\n').length, 27)
  assert.match(csv, /'=SUM/)
  assert.equal((await get('reports/pdf?month=2024-04')).subarray(0, 4).toString(), '%PDF')
})
test('separate owners, authentication and validated requests', async () => {
  assert.equal((await get('analytics/period?month=2024-04', b)).expenses, 0)
  const id = (await get('expenses')).data[0]._id
  await request('expenses/' + id, b, exp, 'PUT', 404)
  await request('expenses/' + id, b, null, 'DELETE', 404)
  await request('expenses', null, null, 'GET', 401)
  await request('auth/firebase-sync', null, { uid: 'invalid' }, 'POST', 401)
  await request('expenses?limit=-1', b, null, 'GET', 400)
  await request('expenses', b, { ...exp, amount: '2.999' }, 'POST', 400)
  await request('receipts/scan-base64', a, { imageBase64: 'invalid' }, 'POST', 400)
})
test('custom category and shared budget totals', async () => {
  const { categories } = await get('users/categories', b)
  const expense = [...categories.expense, { value: 'Pets' }]
  await request('users/categories', b, { expense }, 'PUT')
  await request('users/categories', b, { expense: [...expense, { value: ' pets ' }] }, 'PUT', 400)
  await post('expenses', { ...exp, category: 'Pets', amount: 1250 }, b)
  await request('expenses', a, { ...exp, category: 'Pets' }, 'POST', 400)
  await request('budgets', b, { category: 'Pets', monthlyBudget: 1000 })
  const budget = (await get('budgets?month=2024-04', b)).budgets[0]
  assert.equal(budget.percentage, 125)
  assert.equal(budget.over, 250)
})
test('concurrent duplicate IDs, changed payload conflict', async () => {
  const id = randomUUID()
  const [x, y] = await Promise.all([1, 2].map(() => post('expenses', exp, b, id)))
  assert.equal(x._id, y._id)
  await request('expenses', b, { ...exp, amount: 2 }, 'POST', 409, id)
})
test('concurrent contributions and overfunding', async () => {
  const g = await post('goals', { name: 'Learning', targetAmount: 100 })
  await post('goals', { name: 'Health', targetAmount: 200 })
  await Promise.all(
    [70, 80].map((amount) => request('goals/' + g._id + '/contributions', a, { amount })),
  )
  const stats = await get('goals/stats')
  assert.equal(stats.total_current, 150)
  assert.equal(stats.remaining_amount, 200)
})
test('preview, pause, replay and no automatic backfill', async () => {
  const data = { start: today(), frequency: 'monthly', kind: 'income', source: 'Salary', amount: 1500 }
  assert.equal((await request('schedules/preview', a, data)).upcoming.length, 3)
  const s = await post('schedules', { ...data, confirm: true })
  const status = (v) => request('schedules/' + s._id, a, { status: v }, 'PATCH')
  await status('paused')
  assert.equal((await runDue()).due, 0)
  await status('active')
  assert.equal((await runDue(today(), false)).processed, 1)
  assert.equal((await runDue(today(), false)).due, 0)
  assert.equal((await get('income')).pagination.total, 2)
})
test('provider unavailable gives labelled facts, conversations are private', async () => {
  const result = await request('ai/chat', a, { message: 'Food budget?', month: '2024-04' })
  assert.equal(result.apiUsed, 'rule-based')
  assert.match(result.response, /2,500/)
  await request('ai/conversations/' + result.conversationId, b, null, 'GET', 404)
})
test('ledger list uses a compound index', async () => {
  const row = await models.expense.findOne()
  const stats = await models.expense
    .find({ userId: row.userId })
    .sort({ date: -1, createdAt: -1, _id: -1 })
    .limit(20)
    .explain('executionStats')
  assert.match(JSON.stringify(stats.queryPlanner.winningPlan), /IXSCAN/)
})
test('trend totals, inclusive dates, search and archived categories', async () => {
  const trend = await get('analytics/trend?month=2024-04&months=3')
  assert.equal(trend.series.length, 3)
  assert.equal(trend.series[2].net, 7500)
  const report = await get('expenses?startDate=2024-04-30&endDate=2024-04-30&category=Food')
  assert.equal(report.pagination.total, 25)
  const search = await request('expenses/search', a, { query: 'Food April 2024' })
  assert.equal(search.total, 2500)
  const { categories } = await get('users/categories', b)
  await request(
    'users/categories',
    b,
    { expense: categories.expense.filter((x) => x.value !== 'Pets') },
    'PUT',
  )
  assert.equal((await get('expenses?category=Pets', b)).pagination.total, 1)
  await request('expenses', b, { ...exp, category: 'Pets' }, 'POST', 400)
})
test('two owners and scoped bulk operations', async () => {
  const ids = await Promise.all([1, 2].map(async () => (await post('expenses', exp, b))._id))
  await request('expenses/bulk-remove', b, { ids, confirm: false }, 'POST', 400)
  assert.equal((await request('expenses/bulk-remove', a, { ids, confirm: true })).deletedCount, 0)
  assert.equal((await request('expenses/bulk-remove', b, { ids, confirm: true })).deletedCount, 2)
})
test('10,001 rows rejected for export without truncating analytics', async () => {
  const userId = new mongoose.Types.ObjectId((await get('auth/me', b)).data.user.id)
  await models.expense.collection.insertMany(
    Array.from({ length: 10001 }, () => ({
      userId,
      amount: 0.01,
      date: new Date('2022-04-30'),
      category: 'Food',
    })),
  )
  await request('export/all?month=2022-04', b, null, 'GET', 400)
  const data = await get('analytics/period?month=2022-04', b)
  assert.equal(data.expenses, 100.01)
  assert.equal(data.expenseCount, 10001)
})
test('password reset invalidates old session', async () => {
  await request(
    'users/change-password',
    b,
    { currentPassword: 'Tests!12345', newPassword: 'Tests!23456' },
    'PUT',
  )
  await request('auth/me', b, null, 'GET', 401)
})
