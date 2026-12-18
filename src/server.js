const env = require('./config/env');
const app = require('./app');
const { sequelize } = require('./models');

async function start() {
  await sequelize.authenticate(); // fail fast if the database is unreachable
  app.listen(env.port, () => console.log(`API listening on port ${env.port}`));
}

start().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
