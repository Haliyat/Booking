const { z } = require('zod');

const email = z.string().trim().toLowerCase().email();

const register = z.object({
  name: z.string().trim().min(2).max(100),
  email,
  password: z.string().min(8, 'Password must be at least 8 characters').max(100),
});

const login = z.object({ email, password: z.string().min(1) });

// Used by admins to create provider accounts.
const createProvider = register;

module.exports = { register, login, createProvider };
