const { z } = require('zod');
const { dateString } = require('./common');

// NOTE: there is deliberately no "endAt" here. Zod strips unknown keys, so even if a
// client sends one it never reaches our code (business rule 4).
const create = z.object({
  providerId: z.number().int().positive(),
  serviceId: z.number().int().positive(),
  startAt: z.string().datetime({ offset: true, message: 'startAt must be an ISO 8601 date-time' }),
});

const updateStatus = z.object({
  status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']),
});

const list = z.object({
  status: z.enum(['pending', 'confirmed', 'cancelled', 'completed']).optional(),
  from: dateString.optional(),
  to: dateString.optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = { create, updateStatus, list };
