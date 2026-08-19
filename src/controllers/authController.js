const TenantRepository = require('../models/Tenant');
const UserRepository = require('../models/User');
const { signToken } = require('../utils/jwt');
const { encodeState, decodeState } = require('../utils/oauthState');

/**
 * Finds an existing user for this tenant+provider, or creates one.
 * Matches first on provider identity, falling back to email so a user who
 * previously signed up with Google and later uses GitHub with the same
 * email is linked to the same tenant account rather than duplicated.
 *
 * Exported standalone (not inline in the passport callback) so it can be
 * unit tested without needing a real OAuth handshake.
 */
function findOrCreateUser({ tenantId, provider, providerId, email, displayName, avatarUrl }) {
  if (!tenantId) {
    throw new Error('tenantId is required');
  }

  const tenant = TenantRepository.findById(tenantId);
  if (!tenant) {
    throw new Error(`Unknown tenant: ${tenantId}`);
  }

  const existingByProvider = UserRepository.findByProviderId(tenantId, provider, providerId);
  if (existingByProvider) {
    return existingByProvider;
  }

  const existingByEmail = email ? UserRepository.findByEmail(tenantId, email) : null;
  if (existingByEmail) {
    return existingByEmail;
  }

  return UserRepository.create({ tenantId, provider, providerId, email, displayName, avatarUrl });
}

/** Issues an API JWT for an already-resolved user. */
function issueTokenForUser(user) {
  return signToken(
    {
      userId: user.id,
      tenantId: user.tenantId,
      email: user.email,
      provider: user.provider
    },
    {}
  );
}

module.exports = {
  findOrCreateUser,
  issueTokenForUser,
  encodeState,
  decodeState
};
