import mongoose from 'mongoose'
import { config, validateEnv } from './config/env.js'
import { models } from './services/ledger.js'
import Schedule from './models/Schedule.js'
import User from './models/User.js'
import Budget from './models/Budget.js'
import SavedFilter from './models/SavedFilter.js'
import Achievement from './models/Achievement.js'
import ChatHistory from './models/ChatHistory.js'
import Goal from './models/Goal.js'
validateEnv()
const apply = process.argv.includes('--apply')
try {
  await mongoose.connect(config.mongoUri, {
    autoIndex: false,
    autoCreate: false,
    serverSelectionTimeoutMS: 6000,
  })
  for (const model of [
    ...Object.values(models),
    Schedule,
    User,
    Budget,
    Goal,
    SavedFilter,
    Achievement,
    ChatHistory,
  ]) {
    const diff = await model.diffIndexes()
    console.log(
      model.modelName,
      'missing or different',
      diff.toCreate.length,
      'extra or different (kept)',
      diff.toDrop.length,
    )
    if (apply && diff.toCreate.length) await model.createIndexes()
  }
} catch (error) { console.error(error.name, error.code || "unknown");
  console.error('Index review failed. Check permissions, duplicates and existing index definitions.')
  process.exitCode = 1
} finally {
  await mongoose.disconnect()
}
