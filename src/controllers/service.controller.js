const asyncHandler = require('../utils/asyncHandler');
const serviceService = require('../services/service.service');

exports.list = asyncHandler(async (req, res) => {
  res.json(await serviceService.list(req.query));
});

exports.create = asyncHandler(async (req, res) => {
  res.status(201).json(await serviceService.create(req.user, req.body));
});

exports.update = asyncHandler(async (req, res) => {
  res.json(await serviceService.update(req.user, req.params.id, req.body));
});

exports.remove = asyncHandler(async (req, res) => {
  await serviceService.remove(req.user, req.params.id);
  res.status(204).send();
});
