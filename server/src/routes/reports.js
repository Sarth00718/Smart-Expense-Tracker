import express from 'express'
import auth from '../middleware/auth.js'
import { apiLimiter } from '../middleware/rateLimiter.js'
import { download } from './export.js'
export default express.Router().get('/pdf', apiLimiter, auth, download)
