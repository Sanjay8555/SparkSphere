/**
 * Authentication & Profile Controller (Module 1 — Supabase Edition)
 */
const bcrypt = require('bcryptjs');
const { getSupabase } = require('../config/supabase');
const { INTEREST_OPTIONS } = require('../utils/constants');
const { mapUser } = require('../utils/mappers');
const { signToken } = require('../middleware/auth');
const { AppError, asyncHandler } = require('../middleware/errorHandler');
const { logAudit } = require('../services/auditService');

const AVATAR_PALETTE = ['#4F46E5', '#0EA5E9', '#10B981', '#F59E0B', '#EC4899', '#8B5CF6', '#14B8A6'];

const register = asyncHandler(async (req, res) => {
  const { name, email, password, role, college, skills, interests, bio } = req.body;
  const sb = getSupabase();
  const normalizedEmail = email.toLowerCase().trim();

  const { data: existing } = await sb
    .from('users')
    .select('id')
    .eq('email', normalizedEmail)
    .maybeSingle();

  if (existing) {
    throw new AppError('An account with this email already exists', 409);
  }

  const safeRole = role === 'mentor' ? 'mentor' : 'student';
  const avatarColor = AVATAR_PALETTE[Math.floor(Math.random() * AVATAR_PALETTE.length)];
  const passwordHash = await bcrypt.hash(password, 10);

  const { data: row, error } = await sb
    .from('users')
    .insert({
      name: name.trim(),
      email: normalizedEmail,
      password_hash: passwordHash,
      role: safeRole,
      college: (college || '').trim(),
      skills: Array.isArray(skills) ? [...new Set(skills.map((s) => String(s).trim()).filter(Boolean))].slice(0, 25) : [],
      interests: Array.isArray(interests) ? [...new Set(interests.map((s) => String(s).trim()).filter(Boolean))].slice(0, 14) : [],
      bio: (bio || '').trim(),
      avatar_color: avatarColor,
    })
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400);

  const user = mapUser(row);
  const token = signToken(user);

  await logAudit({
    actor: user,
    action: 'user.register',
    targetType: 'User',
    targetId: user.id,
    details: `New ${safeRole} registered: ${user.email}`,
    req,
  });

  res.status(201).json({ success: true, token, user });
});

const login = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const sb = getSupabase();

  const { data: row } = await sb
    .from('users')
    .select('*')
    .eq('email', email.toLowerCase().trim())
    .maybeSingle();

  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    throw new AppError('Invalid email or password', 401);
  }

  if (row.role === 'admin') {
    throw new AppError(
      'Administrators must sign in through the dedicated Admin Login Portal (/admin/login)',
      403
    );
  }

  if (row.is_blocked) {
    throw new AppError('Your account has been suspended by an administrator', 403);
  }

  await sb
    .from('users')
    .update({ last_active_at: new Date().toISOString() })
    .eq('id', row.id);

  const user = mapUser(row);
  const token = signToken(user);

  await logAudit({
    actor: user,
    action: 'user.login',
    targetType: 'User',
    targetId: user.id,
    details: `User signed in: ${user.email}`,
    req,
  });

  res.json({ success: true, token, user });
});

/**
 * Dedicated Admin Portal Login — strictly allows only accounts with role === 'admin'.
 */
const adminLogin = asyncHandler(async (req, res) => {
  const { email, password } = req.body;
  const sb = getSupabase();

  const { data: row } = await sb
    .from('users')
    .select('*')
    .eq('email', email.toLowerCase().trim())
    .maybeSingle();

  if (!row || !(await bcrypt.compare(password, row.password_hash))) {
    throw new AppError('Invalid administrator credentials', 401);
  }

  if (row.role !== 'admin') {
    await logAudit({
      actor: mapUser(row),
      action: 'admin.login_denied',
      targetType: 'User',
      targetId: row.id,
      details: `Non-admin (${row.role}) attempted Admin Portal login: ${row.email}`,
      req,
    });
    throw new AppError('Access denied — this login portal is restricted to administrators only', 403);
  }

  if (row.is_blocked) {
    throw new AppError('This administrator account has been suspended', 403);
  }

  await sb
    .from('users')
    .update({ last_active_at: new Date().toISOString() })
    .eq('id', row.id);

  const user = mapUser(row);
  const token = signToken(user);

  await logAudit({
    actor: user,
    action: 'admin.portal_login',
    targetType: 'User',
    targetId: user.id,
    details: `Administrator signed in via Admin Portal: ${user.email}`,
    req,
  });

  res.json({ success: true, token, user });
});

const logout = asyncHandler(async (req, res) => {
  await logAudit({
    actor: req.user,
    action: 'user.logout',
    targetType: 'User',
    targetId: req.user.id,
    details: `User signed out: ${req.user.email}`,
    req,
  });
  res.json({ success: true, message: 'Logged out successfully' });
});

const getMe = asyncHandler(async (req, res) => {
  res.json({ success: true, user: req.user, interestOptions: INTEREST_OPTIONS });
});

const updateProfile = asyncHandler(async (req, res) => {
  const sb = getSupabase();
  const updates = {};
  if (req.body.name !== undefined) updates.name = String(req.body.name).trim();
  if (req.body.college !== undefined) updates.college = String(req.body.college).trim();
  if (req.body.bio !== undefined) updates.bio = String(req.body.bio).trim();
  if (Array.isArray(req.body.skills)) {
    updates.skills = [...new Set(req.body.skills.map((s) => String(s).trim()).filter(Boolean))].slice(0, 25);
  }
  if (Array.isArray(req.body.interests)) {
    updates.interests = [...new Set(req.body.interests.map((s) => String(s).trim()).filter(Boolean))].slice(0, 14);
  }

  const { data: row, error } = await sb
    .from('users')
    .update(updates)
    .eq('id', req.user.id)
    .select('*')
    .single();

  if (error) throw new AppError(error.message, 400);

  const user = mapUser(row);
  await logAudit({
    actor: req.user,
    action: 'user.profile_update',
    targetType: 'User',
    targetId: user.id,
    details: `Updated profile fields: ${Object.keys(updates).join(', ')}`,
    req,
  });

  res.json({ success: true, user });
});

const changePassword = asyncHandler(async (req, res) => {
  const { currentPassword, newPassword } = req.body;
  const sb = getSupabase();
  const { data: row } = await sb
    .from('users')
    .select('id, email, password_hash')
    .eq('id', req.user.id)
    .maybeSingle();

  if (!row || !(await bcrypt.compare(currentPassword, row.password_hash))) {
    throw new AppError('Current password is incorrect', 401);
  }

  const newHash = await bcrypt.hash(newPassword, 10);
  await sb.from('users').update({ password_hash: newHash }).eq('id', row.id);

  await logAudit({
    actor: req.user,
    action: 'user.password_change',
    targetType: 'User',
    targetId: row.id,
    details: `Password updated by ${row.email}`,
    req,
  });

  res.json({ success: true, message: 'Password updated successfully' });
});

const listMentors = asyncHandler(async (_req, res) => {
  const { data } = await getSupabase()
    .from('users')
    .select('id, name, email, role, college, skills, interests, bio, avatar_color, is_blocked, last_active_at, created_at, updated_at')
    .eq('role', 'mentor')
    .eq('is_blocked', false)
    .order('name', { ascending: true });

  res.json({ success: true, mentors: (data || []).map(mapUser) });
});

module.exports = { register, login, adminLogin, logout, getMe, updateProfile, changePassword, listMentors };
