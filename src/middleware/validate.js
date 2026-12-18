const AppError = require('../utils/AppError');

// validate({ body, params, query }) runs each Zod schema and replaces the raw
// input with the cleaned (parsed) values. Failure -> 400 with field details.
const validate = (schemas) => (req, res, next) => {
  for (const part of ['params', 'query', 'body']) {
    if (!schemas[part]) continue;
    const result = schemas[part].safeParse(req[part]);
    if (!result.success) {
      const details = result.error.issues.map((i) => ({ field: i.path.join('.'), message: i.message }));
      return next(new AppError(400, 'Validation failed', 'VALIDATION_ERROR', details));
    }
    if (part === 'query') {
      Object.defineProperty(req, 'query', { value: result.data, writable: true, configurable: true });
    } else {
      req[part] = result.data;
    }
  }
  next();
};

module.exports = validate;
