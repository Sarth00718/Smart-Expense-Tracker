import mongoose from 'mongoose'
import { config } from './env.js'
let stopped = false,
  task
mongoose.connection.on('error', () => console.error('Database connection error'))
async function open() {
  while (!stopped) {
    try {
      await mongoose.connect(config.mongoUri, {
        serverSelectionTimeoutMS: 6000,
        socketTimeoutMS: 45000,
        maxPoolSize: 12,
        autoIndex: config.nodeEnv !== 'production',
      })
      return true
    } catch {
      console.error('Database not ready')
      if (config.nodeEnv === 'test' || process.argv[1]?.endsWith('runner.js')) return false
      await new Promise((r) => setTimeout(r, 5000))
    }
  }
}
export default {
  connect() {
    return (task ??= open())
  },
  isConnected: () => mongoose.connection.readyState === 1,
  async disconnect() {
    stopped = true
    await mongoose.disconnect()
  },
}
