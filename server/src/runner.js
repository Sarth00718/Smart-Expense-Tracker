import { validateEnv } from './config/env.js'
import database from './config/database.js'
import { models } from './services/ledger.js'
import { runDue } from './services/schedules.js'
validateEnv()
const dryRun = !process.argv.includes('--apply')
try {
  await database.connect()
  if (!database.isConnected()) throw Error()
  if (!dryRun)
    for (const m of Object.values(models)) {
      const ready = (await m.listIndexes()).some((i) => i.unique && i.key.userId && i.key.operationId)
      if (!ready) throw Error()
    }
  const result = await runDue(undefined, dryRun)
  console.log({ dryRun, ...result })
  if (result.failed) process.exitCode = 1
} catch {
  console.error('Schedule run failed. Check database readiness and indexes.')
  process.exitCode = 1
} finally {
  await database.disconnect()
}
