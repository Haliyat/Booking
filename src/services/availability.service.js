const { Op } = require('sequelize');
const AppError = require('../utils/AppError');
const { sequelize, User, Service, Availability, Booking } = require('../models');
const { timeToMinutes, utcDate, addMinutes } = require('../utils/time');

const DEFAULT_SLOT_MINUTES = 30;

async function findProviderOrFail(id) {
  const provider = await User.findOne({ where: { id, role: 'provider' } });
  if (!provider) throw new AppError(404, 'Provider not found', 'NOT_FOUND');
  return provider;
}

// Replaces the provider's whole weekly schedule with the one sent.
async function setAvailability(user, providerId, windows) {
  if (user.role !== 'admin' && user.id !== providerId) {
    throw new AppError(403, 'You can only change your own availability', 'FORBIDDEN');
  }
  await findProviderOrFail(providerId);

  // Windows on the same day must not overlap each other.
  const sorted = [...windows].sort((a, b) => a.dayOfWeek - b.dayOfWeek || a.startTime.localeCompare(b.startTime));
  for (let i = 1; i < sorted.length; i++) {
    const prev = sorted[i - 1];
    const cur = sorted[i];
    if (prev.dayOfWeek === cur.dayOfWeek && cur.startTime < prev.endTime) {
      throw new AppError(400, 'Availability windows on the same day overlap', 'VALIDATION_ERROR');
    }
  }

  return sequelize.transaction(async (t) => {
    await Availability.destroy({ where: { providerId }, transaction: t });
    await Availability.bulkCreate(sorted.map((w) => ({ ...w, providerId })), { transaction: t });
    return Availability.findAll({
      where: { providerId },
      order: [['dayOfWeek', 'ASC'], ['startTime', 'ASC']],
      transaction: t,
    });
  });
}

// Rule 8: returns only slots that are free (not overlapping a pending/confirmed booking) and in the future.
async function getFreeSlots(providerId, date, serviceId) {
  await findProviderOrFail(providerId);

  let slotMinutes = DEFAULT_SLOT_MINUTES;
  if (serviceId) {
    const service = await Service.findOne({ where: { id: serviceId, providerId } });
    if (!service) throw new AppError(404, 'Service not found for this provider', 'NOT_FOUND');
    slotMinutes = service.durationMinutes;
  }

  const dayStart = utcDate(date, '00:00');
  const dayEnd = addMinutes(dayStart, 24 * 60);
  const dayOfWeek = dayStart.getUTCDay();

  const windows = await Availability.findAll({ where: { providerId, dayOfWeek }, order: [['startTime', 'ASC']] });
  const booked = await Booking.findAll({
    where: {
      providerId,
      status: { [Op.in]: ['pending', 'confirmed'] },
      startAt: { [Op.lt]: dayEnd },
      endAt: { [Op.gt]: dayStart },
    },
  });

  const now = new Date();
  const slots = [];
  for (const w of windows) {
    const windowEnd = utcDate(date, w.endTime);
    for (let s = utcDate(date, w.startTime); addMinutes(s, slotMinutes) <= windowEnd; s = addMinutes(s, slotMinutes)) {
      const e = addMinutes(s, slotMinutes);
      const taken = booked.some((b) => b.startAt < e && b.endAt > s);
      if (!taken && s > now) slots.push({ startAt: s.toISOString(), endAt: e.toISOString() });
    }
  }
  return { providerId, date, slotMinutes, slots };
}

module.exports = { setAvailability, getFreeSlots, findProviderOrFail, timeToMinutes };
