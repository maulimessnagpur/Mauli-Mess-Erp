import { logger } from '../utils/logger.js'

export const errorMiddleware = (err, req, res, _next) => {
  void _next
  logger.error(`${req.method} ${req.originalUrl} -> ${err.message}`, { stack: err.stack })

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern || {})[0] || 'field'
    return res.status(409).json({
      success: false,
      message: `Duplicate value for ${field}`,
    })
  }

  if (err.name === 'CastError') {
    return res.status(400).json({
      success: false,
      message: `Invalid ${err.path || 'identifier'} format`,
    })
  }

  if (err.name === 'ValidationError') {
    const messages = Object.values(err.errors).map((e) => e.message)
    return res.status(400).json({
      success: false,
      message: messages.join(', '),
    })
  }

  if (err.name === 'MulterError') {
    return res.status(400).json({
      success: false,
      message: err.message || 'File upload error',
    })
  }

  const status = err.statusCode || err.status || 500
  const message =
    status >= 500 && process.env.NODE_ENV === 'production'
      ? 'Internal Server Error'
      : err.message || 'Internal Server Error'

  return res.status(status).json({
    success: false,
    message,
  })
}
