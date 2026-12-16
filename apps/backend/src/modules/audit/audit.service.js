async function recordAudit(txOrPrisma, { userId, action, entityType, entityId, details }) {
  return txOrPrisma.auditLog.create({
    data: {
      userId: userId || null,
      action,
      entityType,
      entityId: entityId || null,
      details: typeof details === 'string' ? details : details ? JSON.stringify(details) : null,
    },
  });
}

module.exports = { recordAudit };
