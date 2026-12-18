const { Op } = require('sequelize');
const AppError = require('../utils/AppError');
const { sequelize, User, Service, Availability, Booking } = require('../models');
const { utcDate, toDateString, addMinutes } = require('../utils/time');

const CANCEL_WINDOW_HOURS = 2;
const ACTIVE = ['pending', 'confirmed']; // statuses that occupy a time slot

// Rule 7: allowed status changes.
const TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['completed', 'cancelled'],
  cancelled: [],
  completed: [],
};

function assertTransition(from, to) {
  if (!TRANSITIONS[from].includes(to)) {
    throw new AppError(409, `Cannot change a booking from "${from}" to "${to}"`, 'INVALID_STATUS_FLOW');
  }
}

const include = [
  { model: Service, as: 'service', attributes: ['id', 'name', 'durationMinutes', 'price'] },
  { model: User, as: 'customer', attributes: ['id', 'name', 'email'] },
  { model: User, as: 'provider', attributes: ['id', 'name', 'email'] },
];

async function findOrFail(id) {
  const booking = await Booking.findByPk(id, { include });
  if (!booking) throw new AppError(404, 'Booking not found', 'NOT_FOUND');
  return booking;
}

async function create(customer, { providerId, serviceId, startAt }) {
  const service = await Service.findByPk(serviceId);
  if (!service) throw new AppError(404, 'Service not found', 'NOT_FOUND');
  if (service.providerId !== providerId) {
    throw new AppError(400, 'This service does not belong to that provider', 'VALIDATION_ERROR');
  }

  const start = new Date(startAt);
  const end = addMinutes(start, service.durationMinutes); // Rule 4: server calculates endAt

  // Rule 3: not in the past.
  if (start <= new Date()) throw new AppError(400, 'Booking cannot start in the past', 'BOOKING_IN_PAST');

  const id = await sequelize.transaction(async (t) => {
    // Rule 1 (concurrency): lock the provider row. A second request for the same provider
    // waits here until the first transaction commits, then sees the first booking.
    const provider = await User.findOne({
      where: { id: providerId, role: 'provider' },
      transaction: t,
      lock: t.LOCK.UPDATE,
    });
    if (!provider) throw new AppError(404, 'Provider not found', 'NOT_FOUND');

    // Rule 2: must fit entirely inside one availability window of that day.
    const dateStr = toDateString(start);
    const windows = await Availability.findAll({
      where: { providerId, dayOfWeek: start.getUTCDay() },
      transaction: t,
    });
    const fits = windows.some((w) => utcDate(dateStr, w.startTime) <= start && end <= utcDate(dateStr, w.endTime));
    if (!fits) {
      throw new AppError(400, "Booking is outside the provider's availability", 'OUTSIDE_AVAILABILITY');
    }

    // Rule 1: overlap test (existing.start < new.end AND existing.end > new.start).
    // This also catches a new booking that completely surrounds an existing one.
    const clash = await Booking.findOne({
      where: { providerId, status: { [Op.in]: ACTIVE }, startAt: { [Op.lt]: end }, endAt: { [Op.gt]: start } },
      transaction: t,
    });
    if (clash) throw new AppError(409, 'This time slot is already booked', 'SLOT_TAKEN');

    const booking = await Booking.create(
      { customerId: customer.id, providerId, serviceId, startAt: start, endAt: end, status: 'pending' },
      { transaction: t }
    );
    return booking.id;
  });

  return findOrFail(id);
}

async function list(user, { status, from, to, page, limit }) {
  const where = {};
  if (user.role === 'customer') where.customerId = user.id;
  if (user.role === 'provider') where.providerId = user.id;
  if (status) where.status = status;
  if (from || to) {
    where.startAt = {};
    if (from) where.startAt[Op.gte] = utcDate(from, '00:00');
    if (to) where.startAt[Op.lt] = addMinutes(utcDate(to, '00:00'), 24 * 60);
  }
  const { rows, count } = await Booking.findAndCountAll({
    where,
    include,
    order: [['startAt', 'ASC']],
    limit,
    offset: (page - 1) * limit,
  });
  return { data: rows, page, limit, total: count };
}

async function getOne(user, id) {
  const booking = await findOrFail(id);
  const allowed =
    user.role === 'admin' || booking.customerId === user.id || booking.providerId === user.id;
  if (!allowed) throw new AppError(403, 'You cannot view this booking', 'FORBIDDEN');
  return booking;
}

// Provider confirms/declines/completes. Admin may do it for anyone.
async function updateStatus(user, id, status) {
  const booking = await findOrFail(id);
  // Rule 6: provider ownership.
  if (user.role === 'provider' && booking.providerId !== user.id) {
    throw new AppError(403, 'This booking is not assigned to you', 'FORBIDDEN');
  }
  assertTransition(booking.status, status);
  await booking.update({ status });
  return booking;
}

// Customer (or admin) cancels. Soft-cancel: the row stays, status becomes "cancelled".
async function cancel(user, id) {
  const booking = await findOrFail(id);
  if (user.role === 'customer') {
    if (booking.customerId !== user.id) throw new AppError(403, 'You can only cancel your own bookings', 'FORBIDDEN');
    // Rule 5: at least 2 hours before start.
    const cutoff = addMinutes(booking.startAt, -CANCEL_WINDOW_HOURS * 60);
    if (new Date() > cutoff) {
      throw new AppError(403, `Bookings can only be cancelled at least ${CANCEL_WINDOW_HOURS} hours before they start`, 'CANCELLATION_WINDOW_CLOSED');
    }
  }
  assertTransition(booking.status, 'cancelled');
  await booking.update({ status: 'cancelled' });
  return booking;
}

module.exports = { create, list, getOne, updateStatus, cancel };
