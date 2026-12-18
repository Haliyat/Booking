const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { User } = require('../models');

const publicUser = (u) => ({ id: u.id, name: u.name, email: u.email, role: u.role });

const signToken = (user) =>
  jwt.sign({ sub: user.id, role: user.role }, env.jwtSecret, { expiresIn: env.jwtExpiresIn });

async function createUser({ name, email, password }, role) {
  const existing = await User.findOne({ where: { email } });
  if (existing) throw new AppError(409, 'Email is already registered', 'EMAIL_TAKEN');
  const passwordHash = await bcrypt.hash(password, 10);
  return User.create({ name, email, passwordHash, role });
}

// Public sign-up can only ever create customers. Admin/provider accounts are made by an admin.
async function register(data) {
  const user = await createUser(data, 'customer');
  return { user: publicUser(user), token: signToken(user) };
}

async function login({ email, password }) {
  const user = await User.findOne({ where: { email } });
  const ok = user && (await bcrypt.compare(password, user.passwordHash));
  if (!ok) throw new AppError(401, 'Invalid email or password', 'INVALID_CREDENTIALS');
  return { user: publicUser(user), token: signToken(user) };
}

async function createProvider(data) {
  const user = await createUser(data, 'provider');
  return publicUser(user);
}

const listProviders = async () =>
  (await User.findAll({ where: { role: 'provider' }, order: [['id', 'ASC']] })).map(publicUser);

module.exports = { register, login, createProvider, listProviders, createUser, publicUser };
