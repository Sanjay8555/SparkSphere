/**
 * Auth & Profile Routes (/api/auth)
 */
const express = require('express');
const { body } = require('express-validator');
const { register, login, adminLogin, logout, getMe, updateProfile, changePassword, listMentors } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { authLimiter } = require('../middleware/rateLimiter');

const router = express.Router();

router.post(
  '/register',
  authLimiter,
  [
    body('name').trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2–80 characters'),
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('role').optional().isIn(['student', 'mentor']).withMessage('Role must be student or mentor'),
  ],
  validate,
  register
);

router.post(
  '/login',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  login
);

router.post(
  '/admin/login',
  authLimiter,
  [
    body('email').isEmail().normalizeEmail().withMessage('Valid administrator email is required'),
    body('password').notEmpty().withMessage('Password is required'),
  ],
  validate,
  adminLogin
);

router.post('/logout', protect, logout);
router.get('/me', protect, getMe);
router.get('/mentors', protect, listMentors);

router.put(
  '/profile',
  protect,
  [
    body('name').optional().trim().isLength({ min: 2, max: 80 }).withMessage('Name must be 2–80 characters'),
    body('college').optional().trim().isLength({ max: 120 }).withMessage('College name is too long'),
    body('bio').optional().trim().isLength({ max: 600 }).withMessage('Bio cannot exceed 600 characters'),
    body('skills').optional().isArray().withMessage('Skills must be an array'),
    body('interests').optional().isArray().withMessage('Interests must be an array'),
  ],
  validate,
  updateProfile
);

router.put(
  '/password',
  protect,
  [
    body('currentPassword').notEmpty().withMessage('Current password is required'),
    body('newPassword').isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
  ],
  validate,
  changePassword
);

module.exports = router;
