/**
 * In-memory data store.
 *
 * This exists so the base app runs and is testable with zero external
 * dependencies. Swap TenantRepository/UserRepository's internals for a real
 * database (Postgres, Mongo, etc.) later -- the rest of the app only talks
 * to the repository interfaces below, never to this store directly.
 */

function createStore() {
  return {
    tenants: new Map(), // id -> tenant
    tenantsBySlug: new Map(), // slug -> id
    users: new Map(), // id -> user
    // composite index: `${tenantId}:${provider}:${providerId}` -> userId
    usersByProviderIndex: new Map(),
    // composite index: `${tenantId}:${email}` -> userId
    usersByEmailIndex: new Map()
  };
}

let store = createStore();

/** Resets all in-memory data. Intended for use in tests / dev reloads. */
function reset() {
  store = createStore();
}

function getStore() {
  return store;
}

module.exports = { getStore, reset };
