# MediShop Pharmacy POS & Inventory Management System

Production-ready, offline-capable Windows desktop application for an Indian medical store built with **Electron + React + Material UI + Node.js/Express + Prisma + SQLite**.

## Architecture
- **Desktop Shell (`apps/desktop/electron/`)**: Context-isolated Electron main/preload bridge with native printing support (`80mm` thermal & `A4` PDF).
- **Frontend (`apps/desktop/renderer/`)**: React 19, Vite, Material UI, Zustand, React Router.
- **Backend (`apps/backend/src/`)**: Modular Express REST API with Zod validation, JWT + RBAC (`ADMIN`, `MANAGER`, `CASHIER`), PDFKit Indian GST invoices, and transactional stock/ledger updates.
- **Database (`prisma/schema.prisma`)**: Embedded SQLite (`WAL` mode + `PRAGMA foreign_keys = ON`) with 30 normalized tables, integer-paise monetary storage, and AES-256-GCM encrypted backup/restore scripts (`scripts/backup.js`, `scripts/restore.js`).

## Quick Start

1. **Generate Prisma Client, Push Schema & Seed Demo Data:**
   ```bash
   npm run prisma:generate
   npm --workspace=apps/backend run prisma:push
   npm run prisma:seed
   ```
2. **Run Backend + React + Electron in Dev Mode:**
   ```bash
   npm run dev:desktop
   ```
3. **Default Login Credentials:**
   - Admin: `admin` / `admin123`
   - Manager: `manager` / `manager123`
   - Cashier: `cashier` / `cashier123`
4. **Run Tests:**
   ```bash
   npm test
   ```
5. **Encrypted Database Backup & Restore:**
   ```bash
   npm run backup
   node scripts/restore.js backups/<backup-file>.db.enc
   ```
