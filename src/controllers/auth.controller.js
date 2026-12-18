const asyncHandler = require('../utils/asyncHandler');
const authService = require('../services/auth.service');

exports.register = asyncHandler(async (req, res) => {
  res.status(201).json(await authService.register(req.body));
});

exports.login = asyncHandler(async (req, res) => {
  res.json(await authService.login(req.body));
});

exports.createProvider = asyncHandler(async (req, res) => {
  res.status(201).json(await authService.createProvider(req.body));
});

exports.listProviders = asyncHandler(async (req, res) => {
  res.json(await authService.listProviders());
});
