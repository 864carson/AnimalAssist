const express = require('express');
const tenantResolver = require('../middleware/tenantResolver');
const { requireAuth } = require('../middleware/auth');
const UserRepository = require('../models/User');

const router = express.Router();

// Every route below requires both a resolvable tenant and a valid JWT
// scoped to that tenant.
router.use(tenantResolver());
router.use(requireAuth);

router.get('/me', (req, res) => {
  const user = UserRepository.findById(req.tenant.id, req.user.userId);

  if (!user) {
    return res.status(404).json({ error: 'User not found' });
  }

  res.json(user);
});

router.get('/', (req, res) => {
  res.json(UserRepository.listByTenant(req.tenant.id));
});

module.exports = router;
