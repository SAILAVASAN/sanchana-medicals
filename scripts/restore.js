const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });

const DB_PATH = path.resolve(__dirname, '../prisma/data/pharmacy.db');
const SECRET = process.env.BACKUP_ENCRYPTION_KEY || 'medishop-backup-key-32bytes-long!';

function deriveKey(secret) {
  return crypto.createHash('sha256').update(secret).digest();
}

function restoreBackup(encryptedFilePath) {
  if (!encryptedFilePath || !fs.existsSync(encryptedFilePath)) {
    console.error('Usage: node scripts/restore.js <path-to-backup.db.enc>');
    process.exit(1);
  }

  const payload = fs.readFileSync(encryptedFilePath);
  const iv = payload.subarray(0, 12);
  const tag = payload.subarray(12, 28);
  const ciphertext = payload.subarray(28);

  const decipher = crypto.createDecipheriv('aes-256-gcm', deriveKey(SECRET), iv);
  decipher.setAuthTag(tag);
  const plain = Buffer.concat([decipher.update(ciphertext), decipher.final()]);

  const dir = path.dirname(DB_PATH);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(DB_PATH, plain);
  console.log(`Database restored successfully to ${DB_PATH}`);
}

if (require.main === module) {
  restoreBackup(process.argv[2]);
}

module.exports = { restoreBackup };
