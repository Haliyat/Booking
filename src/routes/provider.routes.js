const router = require('express').Router();
const authController = require('../controllers/auth.controller');
const availabilityController = require('../controllers/availability.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam } = require('../validators/common');
const authV = require('../validators/auth.validators');
const availV = require('../validators/availability.validators');

router.use(authenticate);

router.get('/', authController.listProviders);
router.post('/', authorize('admin'), validate({ body: authV.createProvider }), authController.createProvider);

router.put(
  '/:id/availability',
  authorize('admin', 'provider'),
  validate({ params: idParam, body: availV.setAvailability }),
  availabilityController.set
);
router.get(
  '/:id/slots',
  validate({ params: idParam, query: availV.slotsQuery }),
  availabilityController.slots
);

module.exports = router;
