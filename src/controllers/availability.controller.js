const asyncHandler = require('../utils/asyncHandler');
const availabilityService = require('../services/availability.service');

exports.set = asyncHandler(async (req, res) => {
  res.json(await availabilityService.setAvailability(req.user, req.params.id, req.body.availability));
});

exports.slots = asyncHandler(async (req, res) => {
  const { date, serviceId } = req.query;
  res.json(await availabilityService.getFreeSlots(req.params.id, date, serviceId));
});
