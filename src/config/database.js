// Used by sequelize-cli (migrations) AND by the app itself.
const env = require('./env');

const options = {
  url: env.databaseUrl,
  dialect: 'postgres',
  logging: false,
  dialectOptions: env.dbSsl ? { ssl: { require: true, rejectUnauthorized: false } } : {},
};

module.exports = {
  development: options,
  test: options,
  production: options,
};
