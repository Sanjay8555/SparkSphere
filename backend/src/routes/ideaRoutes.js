/**
 * Idea CRUD, Sources, Status, Reporting & PDF Export Routes (/api/ideas)
 */
const express = require('express');
const { body } = require('express-validator');
const { IDEA_CATEGORIES, IDEA_STATUSES } = require('../utils/constants');
const {
  getMeta,
  listIdeas,
  getIdea,
  createIdea,
  updateIdea,
  updateStatus,
  deleteIdea,
  saveSourceToIdea,
  removeSavedSource,
  reportIdea,
  exportPdfReport,
} = require('../controllers/ideaController');
const {
  getSuggestedTeammates,
  listJoinRequests,
  createJoinRequest,
  respondJoinRequest,
  listComments,
  addComment,
  reportComment,
  listMentorFeedback,
  addMentorFeedback,
} = require('../controllers/collaborationController');
const { runInsightEngine, runEvaluation } = require('../controllers/aiController');
const { recommendForIdea } = require('../controllers/resourceController');
const { protect, optionalAuth, authorize } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { aiLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.get('/meta', getMeta);
router.get('/', optionalAuth, listIdeas);
router.get('/:id', optionalAuth, getIdea);

router.post(
  '/',
  protect,
  [
    body('title').trim().isLength({ min: 5, max: 140 }).withMessage('Title must be 5–140 characters'),
    body('description').trim().isLength({ min: 20, max: 4000 }).withMessage('Description must be at least 20 characters'),
    body('category').isIn(IDEA_CATEGORIES).withMessage('Please select a valid category'),
    body('problemStatement').trim().isLength({ min: 10, max: 2000 }).withMessage('Problem statement must be at least 10 characters'),
    body('expectedImpact').trim().isLength({ min: 10, max: 2000 }).withMessage('Expected impact must be at least 10 characters'),
    body('status').optional().isIn(IDEA_STATUSES).withMessage('Invalid status'),
    body('teamSize').optional().isInt({ min: 1, max: 20 }).withMessage('Team size must be between 1 and 20'),
    body('budgetUsd').optional().isFloat({ min: 0 }).withMessage('Budget cannot be negative'),
  ],
  validate,
  createIdea
);

router.put(
  '/:id',
  protect,
  [
    body('title').optional().trim().isLength({ min: 5, max: 140 }).withMessage('Title must be 5–140 characters'),
    body('description').optional().trim().isLength({ min: 20, max: 4000 }).withMessage('Description must be at least 20 characters'),
    body('category').optional().isIn(IDEA_CATEGORIES).withMessage('Invalid category'),
    body('status').optional().isIn(IDEA_STATUSES).withMessage('Invalid status'),
  ],
  validate,
  updateIdea
);

router.patch(
  '/:id/status',
  protect,
  [body('status').isIn(IDEA_STATUSES).withMessage('Invalid status value')],
  validate,
  updateStatus
);

router.delete('/:id', protect, deleteIdea);

router.post(
  '/:id/sources',
  protect,
  [
    body('title').trim().notEmpty().withMessage('Source title is required'),
    body('link').trim().isURL().withMessage('Valid source URL is required'),
  ],
  validate,
  saveSourceToIdea
);
router.delete('/:id/sources/:sourceId', protect, removeSavedSource);

router.post('/:id/insights', protect, aiLimiter, runInsightEngine);
router.post('/:id/evaluate', protect, aiLimiter, runEvaluation);
router.post('/:id/resources', protect, aiLimiter, recommendForIdea);

router.get('/:id/report/pdf', protect, exportPdfReport);
router.post('/:id/report', protect, reportIdea);

router.get('/:id/teammates/suggestions', protect, getSuggestedTeammates);
router.get('/:id/requests', protect, listJoinRequests);
router.post('/:id/requests', protect, createJoinRequest);
router.patch('/requests/:requestId', protect, respondJoinRequest);

router.get('/:id/comments', optionalAuth, listComments);
router.post(
  '/:id/comments',
  protect,
  [body('content').trim().isLength({ min: 1, max: 1500 }).withMessage('Comment must be 1–1500 characters')],
  validate,
  addComment
);
router.post('/comments/:commentId/report', protect, reportComment);

router.get('/:id/feedback', optionalAuth, listMentorFeedback);
router.post(
  '/:id/feedback',
  protect,
  authorize('mentor', 'admin'),
  [
    body('rating').isInt({ min: 1, max: 5 }).withMessage('Rating must be between 1 and 5'),
    body('remarks').trim().isLength({ min: 5, max: 2000 }).withMessage('Remarks must be at least 5 characters'),
  ],
  validate,
  addMentorFeedback
);

module.exports = router;
