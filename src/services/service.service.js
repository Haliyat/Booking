const AppError = require('../utils/AppError');
const { Service, User } = require('../models');

async function findOrFail(id) {
  const service = await Service.findByPk(id);
  if (!service) throw new AppError(404, 'Service not found', 'NOT_FOUND');
  return service;
}

// Admins may act on any service; a provider only on their own.
function assertCanManage(user, service) {
  if (user.role !== 'admin' && service.providerId !== user.id) {
    throw new AppError(403, 'You can only manage your own services', 'FORBIDDEN');
  }
}

const list = ({ providerId }) =>
  Service.findAll({ where: providerId ? { providerId } : {}, order: [['id', 'ASC']] });

async function create(user, data) {
  let providerId;
  if (user.role === 'provider') {
    providerId = user.id; // a provider can only create services for themselves
  } else {
    if (!data.providerId) throw new AppError(400, 'providerId is required for admins', 'VALIDATION_ERROR');
    const provider = await User.findOne({ where: { id: data.providerId, role: 'provider' } });
    if (!provider) throw new AppError(404, 'Provider not found', 'NOT_FOUND');
    providerId = provider.id;
  }
  return Service.create({
    name: data.name,
    durationMinutes: data.durationMinutes,
    price: data.price,
    providerId,
  });
}

async function update(user, id, data) {
  const service = await findOrFail(id);
  assertCanManage(user, service);
  return service.update(data);
}

async function remove(user, id) {
  const service = await findOrFail(id);
  assertCanManage(user, service);
  await service.destroy(); // fails with 409 if bookings still reference it
}

module.exports = { list, create, update, remove };
