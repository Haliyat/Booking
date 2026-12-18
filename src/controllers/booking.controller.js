const asyncHandler = require('../utils/asyncHandler');
const bookingService = require('../services/booking.service');

exports.create = asyncHandler(async (req, res) => {
  res.status(201).json(await bookingService.create(req.user, req.body));
});

exports.list = asyncHandler(async (req, res) => {
  res.json(await bookingService.list(req.user, req.query));
});

exports.getOne = asyncHandler(async (req, res) => {
  res.json(await bookingService.getOne(req.user, req.params.id));
});

exports.updateStatus = asyncHandler(async (req, res) => {
  res.json(await bookingService.updateStatus(req.user, req.params.id, req.body.status));
});

exports.cancel = asyncHandler(async (req, res) => {
  res.json(await bookingService.cancel(req.user, req.params.id));
});
