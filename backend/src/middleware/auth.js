/**
 * Authentication & Role-Based Authorization Middleware (Module 1 — Supabase Edition)
 */
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { getSupabase } = require('../config/supabase');
const { mapUser } = require('../utils/mappers');
const { AppError } = require('./errorHandler');

async function protect(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Not authorized — missing Bearer token', 401));
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, env.jwtSecret);
    const sb = getSupabase();

    const { data: userRow, error } = await sb
      .from('users')
      .select('id, name, email, role, college, skills, interests, bio, avatar_color, is_blocked, last_active_at, created_at, updated_at')
      .eq('id', decoded.id)
      .maybeSingle();

    if (error || !userRow) {
      return next(new AppError('User account no longer exists', 401));
    }

    if (userRow.is_blocked) {
      return next(new AppError('Your account has been suspended by an administrator', 403));
    }

    // Update last_active_at asynchronously without blocking request
    sb.from('users')
      .update({ last_active_at: new Date().toISOString() })
      .eq('id', userRow.id)
      .then(() => {})
      .catch(() => {});

    req.user = mapUser(userRow);
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new AppError('Session expired — please sign in again', 401));
    }
    return next(new AppError('Invalid authentication token', 401));
  }
}

async function optionalAuth(req, _res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.split(' ')[1];
      const decoded = jwt.verify(token, env.jwtSecret);
      const sb = getSupabase();
      const { data: userRow } = await sb
        .from('users')
        .select('id, name, email, role, college, skills, interests, bio, avatar_color, is_blocked, last_active_at, created_at, updated_at')
        .eq('id', decoded.id)
        .maybeSingle();
      if (userRow && !userRow.is_blocked) {
        req.user = mapUser(userRow);
      }
    }
  } catch (_err) {
    // Ignore invalid optional tokens
  }
  next();
}

function authorize(...allowedRoles) {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError('Not authorized', 401));
    if (!allowedRoles.includes(req.user.role)) {
      return next(new AppError(`Access denied — requires role: ${allowedRoles.join(' or ')}`, 403));
    }
    next();
  };
}

function signToken(user) {
  return jwt.sign({ id: user.id || user._id, role: user.role }, env.jwtSecret, {
    expiresIn: env.jwtExpiresIn,
  });
}

module.exports = { protect, optionalAuth, authorize, signToken };
