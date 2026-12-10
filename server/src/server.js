import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import { clerkMiddleware } from '@clerk/express';
import { env } from './config/env.js';
import { connectDB } from './config/db.js';
import { Settings } from './models/Settings.js';
import routes from './routes/index.js';
import { errorHandler } from './middleware/errorHandler.js';

const app = express();

// Global Middleware
app.use(helmet());
app.use(cors({ origin: env.clientUrl, credentials: true }));
app.use(morgan('dev'));
app.use(express.json({ limit: '2mb' }));
app.use(clerkMiddleware());

// API Routes
app.use('/api/v1', routes);

// Error Handler
app.use(errorHandler);

// Start Server
const startServer = async () => {
  await connectDB();

  const settingsCount = await Settings.countDocuments();
  if (settingsCount === 0) {
    await Settings.create({});
    console.log('Initialized default Settings document');
  }

  app.listen(env.port, () => {
    console.log(`Mauli Mess ERP Server running on port ${env.port} (${env.nodeEnv})`);
  });
};

startServer();
