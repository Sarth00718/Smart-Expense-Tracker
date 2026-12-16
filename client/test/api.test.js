import { test } from 'node:test'
import assert from 'node:assert/strict'
import api, { read, invalidate } from '../src/services/api.js'
globalThis.window = new EventTarget()
globalThis.localStorage = { user: 'A', token: 'fake-user-a' }
test('deduplicates exact reads only and never extends completed data', async () => {
  let count = 0
  api.defaults.adapter = async (config) => ({ config, data: ++count, status: 200 })
  const a = read('/expenses', { page: 1, q: 'test' }),
    same = read('/expenses', { q: 'test', page: 1 }),
    other = read('/expenses', { page: 2 })
  assert.equal(a, same)
  assert.deepEqual(await Promise.all([a, same, other]), [1, 1, 2])
  assert.equal(await read('/expenses', { q: 'test', page: 1 }), 3)
})
test('rate limited get stops at one retry, write never retries', async () => {
  let calls = 0
  api.defaults.adapter = async (config) => {
    calls++
    throw { config, response: { status: 429, headers: { 'retry-after': '0' } } }
  }
  await assert.rejects(read('/expenses'))
  assert.equal(calls, 2)
  await assert.rejects(api.post('/expenses', {}))
  assert.equal(calls, 3)
})
test('persistent 503 stops and cancellations do not retry', async () => {
  let calls = 0
  api.defaults.adapter = async (config) => {
    calls++
    throw { config, response: { status: 503, headers: {} } }
  }
  await assert.rejects(read('/income'))
  assert.equal(calls, 2)
  const controller = new AbortController()
  controller.abort()
  await assert.rejects(api.get('/income', { signal: controller.signal }))
  assert.equal(calls, 2)
})
test('stale identity cannot receive results', async () => {
  api.defaults.adapter = async (config) => {
    localStorage.token = 'fake-user-b'
    invalidate()
    return { config, data: 'previous', status: 200 }
  }
  await assert.rejects(read('/income'))
})
