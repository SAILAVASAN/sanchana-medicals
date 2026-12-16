require('../config/env');
const { PrismaClient } = require('@prisma/client');

const globalForPrisma = globalThis;
const prisma = globalForPrisma.__medishopPrisma || new PrismaClient();
if (process.env.NODE_ENV !== 'production') {
  globalForPrisma.__medishopPrisma = prisma;
}

async function initDatabase() {
  const url = process.env.DATABASE_URL || '';
  if (url.startsWith('file:')) {
    await prisma.$executeRawUnsafe('PRAGMA foreign_keys = ON;');
    await prisma.$queryRawUnsafe('PRAGMA journal_mode = WAL;');
  }
}

module.exports = { prisma, initDatabase };
