import { config } from '../config/env.js'

/**
 * Sets common security response headers.
 */
export const securityHeaders = (req, res, next) => {
  res.setHeader('X-Frame-Options', 'DENY')
  res.setHeader('X-Content-Type-Options', 'nosniff')
  res.setHeader('X-XSS-Protection', '1; mode=block')
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')

  if (config.nodeEnv === 'production') {
    res.setHeader(
      'Content-Security-Policy',
      "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: https:; font-src 'self' data:;",
    )
  }

  if (req.secure || req.headers['x-forwarded-proto'] === 'https') {
    res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains')
  }

  next()
}

function safe(value, n = 0) {
  if (n > 12) return false
  if (!value || typeof value !== 'object') return true
  return Object.entries(value).every(
    ([key, v]) =>
      !key.startsWith('$') &&
      !key.includes('.') &&
      !['__proto__', 'constructor', 'prototype'].includes(key) &&
      safe(v, n + 1),
  )
}
export const sanitizeInput = (req, res, next) => {
  if (
    !safe(req.body) ||
    !safe(req.query) ||
    Object.values(req.query).some((v) => typeof v !== 'string')
  )
    return res.status(400).json({ error: 'Invalid request fields' })
  next()
}
