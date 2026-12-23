import 'dotenv/config'
import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import dotenv from 'dotenv'
import morgan from 'morgan'
import { clerkMiddleware } from '@clerk/express'
import { createLogger, transports, format } from 'winston'
import connectDB from './config/database.js'
import { rateLimit } from 'express-rate-limit'
import { limiter as authLimiter } from './middleware/rateLimit.js'

// Import routes
import webhookRoutes from './routes/webhooks.js'
import authRoutes from './routes/auth.js'
import customerRoutes from './routes/customers.js'
import userRoutes from './routes/users.js'
import membershipRoutes from './routes/memberships.js'
import planRoutes from './routes/plans.js'
import requestRoutes from './routes/requests.js'
import mealRoutes from './routes/meals.js'
import deliveryRoutes from './routes/deliveries.js'
import paymentRoutes from './routes/payments.js'
import reportRoutes from './routes/reports.js'
import feedbackRoutes from './routes/feedback.js'
import complaintRoutes from './routes/complaints.js'
import notificationRoutes from './routes/notifications.js'
import settingRoutes from './routes/settings.js'
import erpSyncRoutes from './routes/erpSync.js'
import zoneRoutes from './routes/zones.js'
import menuRoutes from './routes/menu.js'
import inquiryRoutes from './routes/inquiries.js'

import { errorMiddleware } from './middleware/error.js'
import { startScheduledJobs } from './services/cronService.js'

// Environment variables loaded via 'dotenv/config' at top of file

// Connect to MongoDB
connectDB()
startScheduledJobs()

// Configure logger
const logger = createLogger({
  level: process.env.NODE_ENV === 'production' ? 'info' : 'debug',
  format: format.combine(
    format.timestamp(),
    format.errors({ stack: true }),
    format.json()
  ),
  transports: [
    new transports.Console({
      format:
        process.env.NODE_ENV === 'production'
          ? format.combine(format.timestamp(), format.simple())
          : format.combine(format.colorize(), format.simple()),
    }),
    new transports.File({ filename: 'logs/error.log', level: 'error' }),
    new transports.File({ filename: 'logs/combined.log' }),
  ],
})

// Create Express app
const app = express()
app.set('trust proxy', 1)
const PORT = process.env.PORT || 5000

// Security middleware
app.use(helmet({
  contentSecurityPolicy: false
}))

// CORS configuration
const allowedOrigins = (
  process.env.NODE_ENV === 'production'
    ? (process.env.CLIENT_URL ? process.env.CLIENT_URL.split(',') : [])
    : ['http://localhost:5173', 'http://localhost:5174']
)
  .map((o) => o.trim().replace(/\/$/, ''))
  .filter(Boolean)

app.use(cors({
  origin: (origin, callback) => {
    if (!origin) return callback(null, true)
    const normalized = origin.replace(/\/$/, '')
    if (allowedOrigins.includes(normalized)) return callback(null, true)
    return callback(new Error(`CORS blocked for origin: ${origin}`))
  },
  credentials: true
}))

// Clerk Webhooks must receive raw body before express.json()
app.use('/api/v1/webhooks', webhookRoutes)

// Body parsing middleware
app.use(express.json({ limit: '10mb' }))
app.use(express.urlencoded({ extended: true, limit: '10mb' }))
app.use('/uploads', express.static('uploads'))

// Clerk Express session & auth middleware (with 60s clock-skew tolerance for local Windows/Mac dev)
app.use(
  clerkMiddleware({
    publishableKey: process.env.CLERK_PUBLISHABLE_KEY?.trim(),
    secretKey: process.env.CLERK_SECRET_KEY?.trim(),
    clockSkewInMs: 60000,
  })
)

// Request logging (only in development)
if (process.env.NODE_ENV !== 'production') {
  app.use(morgan('dev'))
}

// Rate limiting
const generalLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000,
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 1000,
  message: {
    error: 'Too many requests, please try again later.'
  }
})

app.use('/api/v1', generalLimiter)

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    auth: 'clerk',
    version: '1.0.0',
    environment: process.env.NODE_ENV
  })
})

// API Routes
app.use('/api/v1/auth', authLimiter, authRoutes)
app.use('/api/v1/users', userRoutes)
app.use('/api/v1/customers', customerRoutes)
app.use('/api/v1/plans', planRoutes)
app.use('/api/v1/memberships', membershipRoutes)
app.use('/api/v1/requests', requestRoutes)
app.use('/api/v1/meals', mealRoutes)
app.use('/api/kitchen', mealRoutes)
app.use('/api/v1/deliveries', deliveryRoutes)
app.use('/api/v1/payments', paymentRoutes)
app.use('/api/v1/reports', reportRoutes)
app.use('/api/v1/feedback', feedbackRoutes)
app.use('/api/v1/complaints', complaintRoutes)
app.use('/api/v1/notifications', notificationRoutes)
app.use('/api/v1/settings', settingRoutes)
app.use('/api/v1/erp', erpSyncRoutes)
app.use('/api/v1/zones', zoneRoutes)
app.use('/api/v1/menu', menuRoutes)
app.use('/api/v1/inquiries', inquiryRoutes)

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'Mauli Mess ERP API (Clerk Auth)',
    version: '1.0.0',
    endpoints: {
      health: '/health',
      auth: '/api/v1/auth',
      webhooks: '/api/v1/webhooks/clerk'
    }
  })
})

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: `Cannot ${req.method} ${req.path}`
  })
})

// Error handling middleware
app.use(errorMiddleware)

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully')
  server.close(() => {
    logger.info('Server closed')
    process.exit(0)
  })
})

process.on('SIGINT', () => {
  logger.info('SIGINT received, shutting down gracefully')
  server.close(() => {
    logger.info('Server closed')
    process.exit(0)
  })
})

// Start server
const server = app.listen(PORT, () => {
  logger.info(`Server running in ${process.env.NODE_ENV} mode on port ${PORT}`)
  logger.info(`API available at http://localhost:${PORT}`)
})

export default server
