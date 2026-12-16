const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { z } = require('zod');
const { prisma } = require('../../database/prisma');
const { JWT_SECRET } = require('../../config/env');
const { authenticate, requireRole } = require('../../middleware/auth.middleware');
const { AppError } = require('../../middleware/error.middleware');
const { recordAudit } = require('../audit/audit.service');

const router = express.Router();

const loginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

router.post('/login', async (req, res, next) => {
  try {
    const { username, password } = loginSchema.parse(req.body);
    const user = await prisma.user.findUnique({
      where: { username },
      include: {
        role: {
          include: {
            permissions: {
              include: { permission: true },
            },
          },
        },
      },
    });

    if (!user || !user.isActive) {
      throw new AppError('Invalid credentials or inactive account', 401);
    }

    const valid = await bcrypt.compare(password, user.passwordHash);
    if (!valid) {
      throw new AppError('Invalid credentials or inactive account', 401);
    }

    const permissions = user.role.permissions.map((rp) => rp.permission.code);
    const token = jwt.sign(
      {
        id: user.id,
        username: user.username,
        fullName: user.fullName,
        role: user.role.name,
        permissions,
      },
      JWT_SECRET,
      { expiresIn: '12h' }
    );

    await recordAudit(prisma, {
      userId: user.id,
      action: 'LOGIN',
      entityType: 'User',
      entityId: user.id,
    });

    res.json({
      success: true,
      data: {
        token,
        user: {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          role: user.role.name,
          permissions,
        },
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/me', authenticate, async (req, res) => {
  res.json({ success: true, data: req.user });
});

router.get('/users', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const users = await prisma.user.findMany({
      include: { role: true },
      orderBy: { id: 'asc' },
    });
    res.json({
      success: true,
      data: users.map((u) => ({
        id: u.id,
        username: u.username,
        fullName: u.fullName,
        role: u.role.name,
        isActive: u.isActive,
        createdAt: u.createdAt,
      })),
    });
  } catch (err) {
    next(err);
  }
});

const createUserSchema = z.object({
  username: z.string().min(3),
  fullName: z.string().min(2),
  password: z.string().min(6),
  roleName: z.enum(['ADMIN', 'MANAGER', 'CASHIER']),
});

router.post('/users', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const data = createUserSchema.parse(req.body);
    const role = await prisma.role.findUnique({ where: { name: data.roleName } });
    if (!role) throw new AppError('Invalid role', 400);

    const passwordHash = await bcrypt.hash(data.password, 10);
    const created = await prisma.user.create({
      data: {
        username: data.username,
        fullName: data.fullName,
        passwordHash,
        roleId: role.id,
      },
      include: { role: true },
    });

    await recordAudit(prisma, {
      userId: req.user.id,
      action: 'CREATE_USER',
      entityType: 'User',
      entityId: created.id,
      details: { username: created.username, role: data.roleName },
    });

    res.status(201).json({
      success: true,
      data: {
        id: created.id,
        username: created.username,
        fullName: created.fullName,
        role: created.role.name,
        isActive: created.isActive,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.patch('/users/:id/toggle', authenticate, requireRole('ADMIN'), async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (id === req.user.id) {
      throw new AppError('Cannot deactivate your own account', 400);
    }
    const existing = await prisma.user.findUnique({ where: { id } });
    if (!existing) throw new AppError('User not found', 404);

    const updated = await prisma.user.update({
      where: { id },
      data: { isActive: !existing.isActive },
    });
    res.json({ success: true, data: { id: updated.id, isActive: updated.isActive } });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
