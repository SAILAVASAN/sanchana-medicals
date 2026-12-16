const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../../../.env') });

module.exports = {
  PORT: Number(process.env.PORT) || 4500,
  JWT_SECRET: process.env.JWT_SECRET || 'medishop-local-secret-change-in-production',
  DATABASE_URL: process.env.DATABASE_URL || 'file:../data/pharmacy.db',
  NODE_ENV: process.env.NODE_ENV || 'development',
  BACKUP_ENCRYPTION_KEY: process.env.BACKUP_ENCRYPTION_KEY || 'medishop-backup-key-32bytes-long!',
};
