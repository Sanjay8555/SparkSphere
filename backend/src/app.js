/**
 * SparkSphere Express Application Setup
 */
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const env = require('./config/env');
const { apiLimiter } = require('./middleware/rateLimiter');
const { metricsMiddleware } = require('./middleware/metrics');
const { notFound, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const ideaRoutes = require('./routes/ideaRoutes');
const {
  exploreRouter,
  aiRouter,
  notificationRouter,
  dashboardRouter,
  adminRouter,
} = require('./routes/featureRoutes');

const app = express();

// Security & CORS
app.use(helmet());
app.use(
  cors({
    origin: env.clientUrl.split(',').map((u) => u.trim()),
    credentials: true,
  })
);

// Body parsers & request logging
app.use(express.json({ limit: '2mb' }));
app.use(express.urlencoded({ extended: true }));
if (env.nodeEnv !== 'test') {
  app.use(morgan('dev'));
}

// Rate limiting & metrics collection
app.use('/api', apiLimiter, metricsMiddleware);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    success: true,
    service: 'SparkSphere API',
    status: 'healthy',
    timestamp: new Date().toISOString(),
  });
});

// Mount API modules
app.use('/api/auth', authRoutes);
app.use('/api/ideas', ideaRoutes);
app.use('/api/explore', exploreRouter);
app.use('/api/ai', aiRouter);
app.use('/api/notifications', notificationRouter);
app.use('/api/dashboard', dashboardRouter);
app.use('/api/admin', adminRouter);

// Error handlers
app.use(notFound);
app.use(errorHandler);

module.exports = app;
