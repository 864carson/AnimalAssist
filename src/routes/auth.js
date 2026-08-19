const express = require('express');
const passport = require('passport');
const TenantRepository = require('../models/Tenant');
const { encodeState, decodeState, issueTokenForUser } = require('../controllers/authController');

const router = express.Router();

const SUPPORTED_PROVIDERS = {
  google: { scope: ['profile', 'email'] },
  github: { scope: ['user:email'] }
};

/**
 * GET /auth/:provider?tenant=<slug-or-id>
 * Kicks off the OAuth handshake. The tenant is resolved up front and baked
 * into the `state` param so the callback knows which tenant to attach the
 * user to, without needing cookies/session to carry that context.
 */
router.get('/:provider', (req, res, next) => {
  const { provider } = req.params;
  const config = SUPPORTED_PROVIDERS[provider];

  if (!config) {
    return res.status(404).json({ error: `Unsupported provider: ${provider}` });
  }

  const tenantParam = req.query.tenant;
  const tenant = tenantParam
    ? TenantRepository.findBySlug(tenantParam) || TenantRepository.findById(tenantParam)
    : null;

  if (!tenant) {
    return res.status(400).json({ error: 'A valid ?tenant=<slug-or-id> query param is required' });
  }

  const state = encodeState({ tenantId: tenant.id });

  passport.authenticate(provider, { scope: config.scope, session: false, state })(req, res, next);
});

/**
 * GET /auth/:provider/callback
 * Provider redirects here after the user grants/denies access.
 */
router.get('/:provider/callback', (req, res, next) => {
  const { provider } = req.params;

  if (!SUPPORTED_PROVIDERS[provider]) {
    return res.status(404).json({ error: `Unsupported provider: ${provider}` });
  }

  passport.authenticate(provider, { session: false, failureRedirect: '/auth/failure' }, (err, user) => {
    if (err) return next(err);
    if (!user) return res.status(401).json({ error: 'Authentication failed' });

    const token = issueTokenForUser(user);
    res.json({
      token,
      user: {
        id: user.id,
        tenantId: user.tenantId,
        email: user.email,
        displayName: user.displayName,
        provider: user.provider
      }
    });
  })(req, res, next);
});

router.get('/failure', (req, res) => {
  res.status(401).json({ error: 'OAuth authentication failed' });
});

module.exports = router;
