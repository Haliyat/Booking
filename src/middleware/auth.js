const jwt = require('jsonwebtoken');
const env = require('../config/env');
const AppError = require('../utils/AppError');
const { User } = require('../models');

// Rejects the request (401) unless it carries a valid "Authorization: Bearer <token>" header.
async function authenticate(req, res, next) {
  try {
    const header = req.headers.authorization || '';
    const [scheme, token] = header.split(' ');
    if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Authentication required', 'UNAUTHENTICATED');

    let payload;
    try {
      payload = jwt.verify(token, env.jwtSecret);
    } catch (err) {
      throw new AppError(401, 'Invalid or expired token', 'UNAUTHENTICATED');
    }

    const user = await User.findByPk(payload.sub);
    if (!user) throw new AppError(401, 'User no longer exists', 'UNAUTHENTICATED');

    req.user = { id: user.id, role: user.role, name: user.name, email: user.email };
    next();
  } catch (err) {
    next(err);
  }
}

// Role-based authorization: rejects (403) unless the caller's role is in the allowed list.
const authorize = (...roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return next(new AppError(403, 'You do not have permission to do this', 'FORBIDDEN'));
  }
  next();
};

module.exports = { authenticate, authorize };
