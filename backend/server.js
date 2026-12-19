/**
 * SparkSphere Backend Entry Point (Supabase PostgreSQL Edition)
 */
const http = require('http');
const env = require('./src/config/env');
const { connectSupabase } = require('./src/config/supabase');
const { initSocket } = require('./src/config/socket');
const app = require('./src/app');

async function start() {
  await connectSupabase();

  const server = http.createServer(app);
  initSocket(server);

  server.listen(env.port, () => {
    console.log(`[Server] SparkSphere API running on http://localhost:${env.port}`);
    console.log(`[Server] Database: Supabase PostgreSQL | CORS: ${env.clientUrl}`);
  });

  process.on('SIGINT', () => {
    console.log('\n[Server] Shutting down gracefully...');
    server.close(() => process.exit(0));
  });
}

start();
