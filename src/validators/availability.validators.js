const { z } = require('zod');
const { timeString, dateString } = require('./common');

const window = z
  .object({
    dayOfWeek: z.number().int().min(0).max(6),
    startTime: timeString,
    endTime: timeString,
  })
  .refine((w) => w.startTime < w.endTime, { message: 'startTime must be before endTime', path: ['endTime'] });

const setAvailability = z.object({ availability: z.array(window).max(50) });

const slotsQuery = z.object({
  date: dateString,
  serviceId: z.coerce.number().int().positive().optional(),
});

module.exports = { setAvailability, slotsQuery };
