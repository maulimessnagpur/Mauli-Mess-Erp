import { AuditLog } from '../models/AuditLog.js';

export const logAction = async ({
  req = null,
  actor = null,
  action,
  entityType,
  entityId = null,
  details = {},
}) => {
  try {
    const resolvedActor = actor || req?.user || null;
    await AuditLog.create({
      actorId: resolvedActor?._id || null,
      actorRole: resolvedActor?.role || 'anonymous',
      action,
      entityType,
      entityId,
      details,
      ipAddress: req?.ip || null,
    });
  } catch (err) {
    console.error('[AuditLog Error]:', err.message);
  }
};
