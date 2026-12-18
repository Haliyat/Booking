require('dotenv').config({ quiet: true });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: Number(process.env.PORT) || 3000,
  databaseUrl:
    process.env.NODE_ENV === 'test'
      ? process.env.TEST_DATABASE_URL
      : process.env.DATABASE_URL,
  jwtSecret: process.env.JWT_SECRET,
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '1d',
  dbSsl: process.env.DB_SSL === 'true',
};

if (!env.databaseUrl) throw new Error('Database URL is missing in the environment');
if (!env.jwtSecret) throw new Error('JWT_SECRET is missing in the environment');

module.exports = env;
