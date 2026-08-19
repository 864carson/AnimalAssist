const { randomUUID } = require('crypto');
const { getStore } = require('./db');

class TenantRepository {
  /**
   * @param {{name: string, slug: string}} data
   */
  create({ name, slug }) {
    const store = getStore();

    if (!name || !slug) {
      throw new Error('Tenant requires both a name and a slug');
    }

    const normalizedSlug = slug.trim().toLowerCase();

    if (store.tenantsBySlug.has(normalizedSlug)) {
      throw new Error(`Tenant slug "${normalizedSlug}" is already in use`);
    }

    const tenant = {
      id: randomUUID(),
      name,
      slug: normalizedSlug,
      createdAt: new Date().toISOString()
    };

    store.tenants.set(tenant.id, tenant);
    store.tenantsBySlug.set(normalizedSlug, tenant.id);

    return tenant;
  }

  findById(id) {
    const store = getStore();
    return store.tenants.get(id) || null;
  }

  findBySlug(slug) {
    if (!slug) return null;
    const store = getStore();
    const id = store.tenantsBySlug.get(slug.trim().toLowerCase());
    return id ? store.tenants.get(id) : null;
  }

  list() {
    const store = getStore();
    return Array.from(store.tenants.values());
  }
}

module.exports = new TenantRepository();
module.exports.TenantRepository = TenantRepository;
