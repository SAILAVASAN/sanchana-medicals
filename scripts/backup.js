const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const DB_PATH = path.resolve(__dirname, '../prisma/data/pharmacy.db');
const BACKUP_DIR = path.resolve(__dirname, '../backups');
const SECRET = process.env.BACKUP_ENCRYPTION_KEY || 'medishop-backup-key-32bytes-long!';

function deriveKey(secret) {
  return crypto.createHash('sha256').update(secret).digest();
}

function runBackup() {
  if (!fs.existsSync(DB_PATH)) {
    console.error(`Database file not found at ${DB_PATH}`);
    process.exit(1);
  }
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const fileName = `pharmacy-backup-${timestamp}.db.enc`;
  const outPath = path.join(BACKUP_DIR, fileName);

  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', deriveKey(SECRET), iv);
  const plain = fs.readFileSync(DB_PATH);
  const encrypted = Buffer.concat([cipher.update(plain), cipher.final()]);
  const tag = cipher.getAuthTag();

  // Format: [12 bytes IV][16 bytes AuthTag][Encrypted Payload]
  const payload = Buffer.concat([iv, tag, encrypted]);
  fs.writeFileSync(outPath, payload);

  console.log(`Encrypted backup created: ${outPath} (${payload.length} bytes)`);
  return { fileName, outPath, sizeBytes: payload.length };
}

if (require.main === module) {
  runBackup();
}

module.exports = { runBackup };
