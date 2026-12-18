// Creates the first admin account from ADMIN_* variables. Safe to run twice.
require('dotenv').config({ quiet: true });
const { User, sequelize } = require('../src/models');
const { createUser } = require('../src/services/auth.service');

(async () => {
  const { ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env');
  const existing = await User.findOne({ where: { email: ADMIN_EMAIL.toLowerCase() } });
  if (existing) console.log('Admin already exists:', existing.email);
  else {
    const admin = await createUser(
      { name: ADMIN_NAME || 'Admin', email: ADMIN_EMAIL.toLowerCase(), password: ADMIN_PASSWORD },
      'admin'
    );
    console.log('Admin created:', admin.email);
  }
  await sequelize.close();
})().catch((e) => { console.error(e.message); process.exit(1); });
