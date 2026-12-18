const AppError = require('../utils/AppError');

const notFound = (req, res, next) =>
  next(new AppError(404, `Route ${req.method} ${req.originalUrl} not found`, 'NOT_FOUND'));

// Every error in the app ends up here, so every response has the same shape:
// { "error": { "code": "...", "message": "...", "details": [...] } }
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let { statusCode, code, message, details } = err;

  if (err.type === 'entity.parse.failed') {
    statusCode = 400; code = 'INVALID_JSON'; message = 'Request body is not valid JSON';
  } else if (err.name === 'SequelizeUniqueConstraintError') {
    statusCode = 409; code = 'CONFLICT'; message = 'A record with this value already exists';
  } else if (err.name === 'SequelizeForeignKeyConstraintError') {
    statusCode = 409; code = 'CONFLICT'; message = 'This record is still referenced by other records';
  } else if (err.name === 'SequelizeExclusionConstraintError' || err.original?.code === '23P01') {
    statusCode = 409; code = 'SLOT_TAKEN'; message = 'This time slot has just been booked by someone else';
  }

  if (!statusCode) {
    console.error(err);
    statusCode = 500; code = 'INTERNAL_ERROR'; message = 'Something went wrong on the server';
  }

  const body = { error: { code, message } };
  if (details) body.error.details = details;
  res.status(statusCode).json(body);
}

module.exports = { notFound, errorHandler };
