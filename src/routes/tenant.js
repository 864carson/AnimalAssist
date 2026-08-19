const express = require('express');
const TenantRepository = require('../models/Tenant');

const router = express.Router();

/**
 * POST /tenants  { name, slug }
 * Creates a new tenant. In a real app this would be gated behind an admin
 * role / signup flow -- left open here since this is a base template.
 */
router.post('/', (req, res) => {
  const { name, slug } = req.body || {};

  try {
    const tenant = TenantRepository.create({ name, slug });
    res.status(201).json(tenant);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get('/:idOrSlug', (req, res) => {
  const { idOrSlug } = req.params;
  const tenant = TenantRepository.findById(idOrSlug) || TenantRepository.findBySlug(idOrSlug);

  if (!tenant) {
    return res.status(404).json({ error: 'Tenant not found' });
  }

  res.json(tenant);
});

module.exports = router;
