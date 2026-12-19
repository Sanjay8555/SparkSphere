/**
 * Exploration, AI Status, Resource Weights, Notifications, Dashboard & Admin Routes
 */
const express = require('express');
const { searchSources, exploreForIdea, getKeywords } = require('../controllers/exploreController');
const { getAIStatus } = require('../controllers/aiController');
const { getWeights } = require('../controllers/resourceController');
const { listNotifications, markAsRead, markAllAsRead } = require('../controllers/notificationController');
const { getDashboard } = require('../controllers/dashboardController');
const {
  listUsers,
  createUser,
  updateUser,
  deleteUser,
  toggleBlockUser,
  changeUserRole,
  listAllIdeasAdmin,
  updateIdeaAdmin,
  getModerationQueue,
  moderateIdea,
  moderateComment,
  getActiveUsers,
  getSystemMonitoring,
  getAuditLogs,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');
const { exploreLimiter } = require('../middleware/rateLimiter');

// --- Explore Routes ---
const exploreRouter = express.Router();
exploreRouter.get('/search', protect, exploreLimiter, searchSources);
exploreRouter.get('/idea/:ideaId', protect, exploreLimiter, exploreForIdea);
exploreRouter.post('/keywords', protect, exploreLimiter, getKeywords);

// --- AI Info Routes ---
const aiRouter = express.Router();
aiRouter.get('/status', protect, getAIStatus);
aiRouter.get('/resource-weights', getWeights);

// --- Notification Routes ---
const notificationRouter = express.Router();
notificationRouter.use(protect);
notificationRouter.get('/', listNotifications);
notificationRouter.patch('/read-all', markAllAsRead);
notificationRouter.patch('/:id/read', markAsRead);

// --- Dashboard Route ---
const dashboardRouter = express.Router();
dashboardRouter.get('/', protect, getDashboard);

// --- Admin Routes (Strictly Admin Only — Full Platform Access) ---
const adminRouter = express.Router();
adminRouter.use(protect, authorize('admin'));
adminRouter.get('/users', listUsers);
adminRouter.post('/users', createUser);
adminRouter.patch('/users/:id', updateUser);
adminRouter.delete('/users/:id', deleteUser);
adminRouter.patch('/users/:id/block', toggleBlockUser);
adminRouter.patch('/users/:id/role', changeUserRole);
adminRouter.get('/ideas', listAllIdeasAdmin);
adminRouter.patch('/ideas/:id', updateIdeaAdmin);
adminRouter.get('/moderation', getModerationQueue);
adminRouter.patch('/moderation/ideas/:id', moderateIdea);
adminRouter.patch('/moderation/comments/:id', moderateComment);
adminRouter.get('/active-users', getActiveUsers);
adminRouter.get('/monitoring', getSystemMonitoring);
adminRouter.get('/audit-logs', getAuditLogs);

module.exports = {
  exploreRouter,
  aiRouter,
  notificationRouter,
  dashboardRouter,
  adminRouter,
};
