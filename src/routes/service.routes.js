const router = require('express').Router();
const controller = require('../controllers/service.controller');
const { authenticate, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParam } = require('../validators/common');
const v = require('../validators/service.validators');

router.use(authenticate);

router.get('/', validate({ query: v.list }), controller.list);
router.post('/', authorize('admin', 'provider'), validate({ body: v.create }), controller.create);
router.patch('/:id', authorize('admin', 'provider'), validate({ params: idParam, body: v.update }), controller.update);
router.delete('/:id', authorize('admin', 'provider'), validate({ params: idParam }), controller.remove);

module.exports = router;
