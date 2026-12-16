const { PORT } = require('./config/env');
const { initDatabase } = require('./database/prisma');
const app = require('./app');

async function start() {
  await initDatabase();
  app.listen(PORT, '127.0.0.1', () => {
    console.log(`MediShop Backend listening on http://127.0.0.1:${PORT}`);
  });
}

start().catch((err) => {
  console.error('Failed to start backend:', err);
  process.exit(1);
});
