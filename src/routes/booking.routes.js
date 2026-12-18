const router = require('express').Router();
const controller = require('../controllers/booking.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam } = require('../validators/common');
const v = require('../validators/booking.validators');

router.use(authenticate);

router.post('/', authorize('customer'), validate({ body: v.create }), controller.create);
router.get('/', validate({ query: v.list }), controller.list);
router.get('/:id', validate({ params: idParam }), controller.getOne);
router.patch(
  '/:id/status',
  authorize('provider', 'admin'),
  validate({ params: idParam, body: v.updateStatus }),
  controller.updateStatus
);
router.delete('/:id', authorize('customer', 'admin'), validate({ params: idParam }), controller.cancel);

module.exports = router;
