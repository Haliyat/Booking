const router = require('express').Router();
const controller = require('../controllers/auth.controller');
const validate = require('../middleware/validate');
const v = require('../validators/auth.validators');

router.post('/register', validate({ body: v.register }), controller.register);
router.post('/login', validate({ body: v.login }), controller.login);

module.exports = router;
