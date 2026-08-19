const { randomUUID } = require('crypto');
const { getStore } = require('./db');

function providerKey(tenantId, provider, providerId) {
  return `${tenantId}:${provider}:${providerId}`;
}

function emailKey(tenantId, email) {
  return `${tenantId}:${email.trim().toLowerCase()}`;
}

class UserRepository {
  /**
   * Creates a user scoped to a tenant. The same email/provider identity can
   * exist independently in two different tenants -- that isolation is the
   * whole point of multi-tenancy.
   */
  create({ tenantId, provider, providerId, email, displayName, avatarUrl }) {
    if (!tenantId || !provider || !providerId || !email) {
      throw new Error('tenantId, provider, providerId and email are required to create a user');
    }

    const store = getStore();
    const user = {
      id: randomUUID(),
      tenantId,
      provider,
      providerId,
      email: email.trim().toLowerCase(),
      displayName: displayName || email,
      avatarUrl: avatarUrl || null,
      createdAt: new Date().toISOString()
    };

    store.users.set(user.id, user);
    store.usersByProviderIndex.set(providerKey(tenantId, provider, providerId), user.id);
    store.usersByEmailIndex.set(emailKey(tenantId, email), user.id);

    return user;
  }

  findById(tenantId, id) {
    const store = getStore();
    const user = store.users.get(id);
    if (!user || user.tenantId !== tenantId) return null;
    return user;
  }

  findByProviderId(tenantId, provider, providerId) {
    const store = getStore();
    const id = store.usersByProviderIndex.get(providerKey(tenantId, provider, providerId));
    return id ? store.users.get(id) : null;
  }

  findByEmail(tenantId, email) {
    const store = getStore();
    const id = store.usersByEmailIndex.get(emailKey(tenantId, email));
    return id ? store.users.get(id) : null;
  }

  listByTenant(tenantId) {
    const store = getStore();
    return Array.from(store.users.values()).filter((u) => u.tenantId === tenantId);
  }
}

module.exports = new UserRepository();
module.exports.UserRepository = UserRepository;
