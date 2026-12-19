/**
 * Centralized error classes, async wrapper, 404 handler, and global error responder (Supabase Edition).
 */
const { getSupabase, isSupabaseConfigured } = require('../config/supabase');
const env = require('../config/env');

class AppError extends Error {
  constructor(message, statusCode = 500, details = null) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

function asyncHandler(fn) {
  return (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
}

function notFound(req, _res, next) {
  next(new AppError(`Route not found: ${req.method} ${req.originalUrl}`, 404));
}

function errorHandler(err, req, res, _next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal Server Error';
  let details = err.details || undefined;

  // PostgreSQL unique violation
  if (err.code === '23505') {
    statusCode = 409;
    message = 'A record with that unique value already exists';
  }
  // PostgreSQL invalid UUID syntax
  if (err.code === '22P02') {
    statusCode = 400;
    message = 'Invalid identifier format';
  }

  // Persist operational/server errors to api_metrics for Admin Monitoring
  if (statusCode >= 400 && isSupabaseConfigured() && req.originalUrl !== '/favicon.ico') {
    getSupabase()
      .from('api_metrics')
      .insert({
        kind: 'error',
        method: req.method,
        path: req.originalUrl.split('?')[0],
        status_code: statusCode,
        user_id: req.user?.id || null,
        error_message: message.slice(0, 500),
      })
      .then(() => {})
      .catch(() => {});
  }

  res.status(statusCode).json({
    success: false,
    message,
    ...(details ? { details } : {}),
    ...(env.nodeEnv === 'development' && statusCode >= 500 ? { stack: err.stack } : {}),
  });
}

module.exports = { AppError, asyncHandler, notFound, errorHandler };
