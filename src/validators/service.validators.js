const { z } = require('zod');

const create = z.object({
  name: z.string().trim().min(2).max(100),
  durationMinutes: z.number().int().min(5).max(480),
  price: z.number().min(0),
  providerId: z.number().int().positive().optional(), // required only when an admin creates it
});

const update = create
  .omit({ providerId: true })
  .partial()
  .refine((obj) => Object.keys(obj).length > 0, 'Provide at least one field to update');

const list = z.object({ providerId: z.coerce.number().int().positive().optional() });

module.exports = { create, update, list };
