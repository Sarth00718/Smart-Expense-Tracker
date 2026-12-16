export default function errorHandler(err, req, res, next) {
  if (res.headersSent) return next(err)
  let status = err.statusCode || err.status || 500
  let message = err.isOperational ? err.message : 'Request could not be completed'
  if (err.name === 'CastError' || err.errors || err.type === 'entity.parse.failed') {
    status = 400
    message = 'Invalid fields. Check the submitted values.'
  }
  if (err.code === 11000 || err.name === 'VersionError') {
    status = 409
    message = 'Duplicate or outdated record. Refresh and try again.'
  }
  if (status >= 500) {
    message = 'Service temporarily unavailable'
    console.error({ requestId: req.id, status })
  }
  res.status(status).json({ success: false, error: message, requestId: req.id })
}
