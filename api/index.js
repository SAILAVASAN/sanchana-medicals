const { initDatabase } = require('../apps/backend/src/database/prisma');
const app = require('../apps/backend/src/app');

let initialized = false;

module.exports = async (req, res) => {
  if (!initialized) {
    await initDatabase();
    initialized = true;
  }
  return app(req, res);
};
