import { checkIndexes, writable } from './services/readiness.js'
import { randomUUID } from 'node:crypto'
import scheduleRoutes from './routes/schedules.js'
import express from 'express'
import cors from 'cors'
import compression from 'compression'
import { validateEnv, config } from './config/env.js'
import database from './config/database.js'
import errorHandler from './middleware/errorHandler.js'

// Routes
import authRoutes from './routes/auth.js'
import expenseRoutes from './routes/expenses.js'
import incomeRoutes from './routes/income.js'
import budgetRoutes from './routes/budgets.js'
import goalRoutes from './routes/goals.js'
import analyticsRoutes from './routes/analytics.js'
import aiRoutes from './routes/ai.js'
import achievementRoutes from './routes/achievements.js'
import receiptRoutes from './routes/receipts.js'
import budgetRecommendationsRoutes from './routes/budgetRecommendations.js'
import healthRoutes from './routes/health.js'
import reportsRoutes from './routes/reports.js'
import voiceRoutes from './routes/voice.js'
import filtersRoutes from './routes/filters.js'
import usersRoutes from './routes/users.js'
import exportRoutes from './routes/export.js'
import bankImportRoutes from './routes/bankImport.js'

// Middleware
import { securityHeaders, sanitizeInput } from './middleware/security.js'

// Validate required environment variables
validateEnv()

const app = express()
app.set('trust proxy', 1)
app.disable('x-powered-by')
app.use((req, res, next) => {
  req.id = randomUUID()
  res.set('X-Request-ID', req.id)
  res.set('Cache-Control', 'no-store')
  next()
})

// ── Compression ───────────────────────────────────────────────────────────────
app.use(compression())

// ── CORS ──────────────────────────────────────────────────────────────────────
app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true)
      if (
        [config.clientUrl, ...config.allowedOrigins].some(
          (x) => x && x.trim().replace(/\/$/, '') === origin,
        )
      )
        return callback(null, true)
      if (config.nodeEnv !== 'production' && /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin))
        return callback(null, true)
      return callback(null, false)
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'Idempotency-Key'],
  }),
)

// ── Body Parsing ──────────────────────────────────────────────────────────────
app.use(express.json({ limit: '2mb' }))
app.use(express.urlencoded({ extended: true, limit: '2mb' }))

// ── Security Middleware ────────────────────────────────────────────────────────
app.use(securityHeaders)
app.use(sanitizeInput)

// ── Database Connection ───────────────────────────────────────────────────────
database
  .connect()
  .then(() => checkIndexes())
  .catch(() => console.error('Database index verification failed. Run the index preflight.'))

// ── Availability Guard ───────────────────────────────────────────────────────
app.use((req, res, next) => {
  const isHealthRoute =
    req.path === '/health' || req.path.startsWith('/api/health') || req.method === 'OPTIONS'
  if (isHealthRoute) return next()

  if (!database.isConnected() || !writable) {
    return res.status(503).json({
      success: false,
      error: 'Service temporarily unavailable. The database is reconnecting.',
    })
  }

  return next()
})

// ── API Routes ────────────────────────────────────────────────────────────────
app.use('/api/schedules', scheduleRoutes)
app.use('/api/health', healthRoutes) // No rate limit — monitoring
app.use('/api/auth', authRoutes)
app.use('/api/expenses', expenseRoutes)
app.use('/api/income', incomeRoutes)
app.use('/api/budgets', budgetRoutes)
app.use('/api/goals', goalRoutes)
app.use('/api/analytics', analyticsRoutes)
app.use('/api/ai', aiRoutes)
app.use('/api/achievements', achievementRoutes)
app.use('/api/receipts', receiptRoutes)
app.use('/api/budget-recommendations', budgetRecommendationsRoutes)
app.use('/api/reports', reportsRoutes)
app.use('/api/voice', voiceRoutes)
app.use('/api/filters', filtersRoutes)
app.use('/api/users', usersRoutes)
app.use('/api/export', exportRoutes)
app.use('/api/bank-import', bankImportRoutes)

// ── Root ──────────────────────────────────────────────────────────────────────
app.get('/', (_req, res) => {
  res.json({
    message: 'Smart Expense Tracker API',
    version: '2.0.0',
    status: 'running',
    docs: 'See README.md for API documentation',
  })
})

// ── Health Check ──────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => {
  res.json({
    status: database.isConnected() && writable ? 'healthy' : 'starting',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    mongodb: database.isConnected() ? 'connected' : 'disconnected',
  })
})

// ── 404 Handler ───────────────────────────────────────────────────────────────
app.use((_req, res) => {
  res.status(404).json({ error: 'Route not found' })
})

// ── Error Handler ─────────────────────────────────────────────────────────────
app.use(errorHandler)

// ── Graceful Shutdown ─────────────────────────────────────────────────────────
const shutdown = async (signal) => {
  console.log(`${signal} received, shutting down gracefully...`)
  server.closeIdleConnections()
  await Promise.race([new Promise((r) => server.close(r)), new Promise((r) => setTimeout(r, 8000))])
  await database.disconnect()
  process.exit(0)
}
process.on('SIGTERM', () => shutdown('SIGTERM'))
process.on('SIGINT', () => shutdown('SIGINT'))

// ── Start Server ──────────────────────────────────────────────────────────────
const PORT = config.port
const server = app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`)
  console.log(`🌍 Environment: ${config.nodeEnv}`)
})

server.keepAliveTimeout = 65 * 1000
server.headersTimeout = 70 * 1000
server.requestTimeout = 30 * 1000

server.on('error', (error) => {
  if (error.code === 'EADDRINUSE') {
    console.error(`Port ${PORT} is already in use`)
  } else {
    console.error('Server error')
  }
  process.exit(1)
})

export default app
