import express from 'express'
import auth from '../middleware/auth.js'
import { apiLimiter } from '../middleware/rateLimiter.js'
import multer from 'multer'
import Tesseract from 'tesseract.js'
import { parseReceiptText } from '../utils/ocr.js'
import wrap from '../middleware/asyncHandler.js'
import { check } from '../services/finance.js'
const router = express.Router()
router.use(apiLimiter, auth)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5242880, files: 1, fields: 2 },
})
let running = 0
const scan = wrap(async (req, res) => {
  const raw = req.body?.imageBase64
  const buffer =
    req.file?.buffer || (typeof raw === 'string' ? Buffer.from(raw.split(',').pop(), 'base64') : null)
  check(
    buffer?.length > 16 &&
      buffer.length <= 5242880 &&
      ['89504e470d0a1a0a', 'ffd8ff'].some((x) => buffer.subarray(0, 8).toString('hex').startsWith(x)),
    'Use a PNG or JPEG under 5 MB',
  )
  if (running >= 2) return res.status(429).json({ error: 'Scanner busy. Retry shortly.' })
  running++
  try {
    const {
      data: { text },
    } = await Tesseract.recognize(buffer, 'eng')
    res.json({
      success: true,
      extractedText: text,
      parsedData: parseReceiptText(text, req.body.categoryHint),
    })
  } finally {
    running--
  }
})
router.post('/scan', upload.single('receipt'), scan)
router.post('/scan-base64', scan)
router.use((err, req, res, next) =>
  err instanceof multer.MulterError
    ? res.status(400).json({ error: 'Invalid receipt upload' })
    : next(err),
)
export default router
