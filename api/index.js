/**
 * Vercel Serverless Entry Point for SparkSphere Express API.
 * Handles all /api/* requests when deployed as a single Vercel project.
 * (Render / local dev continue using backend/server.js with persistent Socket.io.)
 */
const app = require('../backend/src/app');

module.exports = app;
