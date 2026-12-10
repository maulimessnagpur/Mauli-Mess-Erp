import { env } from '../config/env.js';

export const errorHandler = (err, _req, res, _next) => {
  const statusCode = err.statusCode || 500;
  const message = err.message || 'Internal Server Error';

  if (env.nodeEnv === 'development') {
    console.error('[Error]:', err);
  }

  return res.status(statusCode).json({
    success: false,
    data: err.errors?.length ? { errors: err.errors } : null,
    message,
  });
};
