const { resetWithTenant } = require('../helpers/setup');
const { findOrCreateUser, issueTokenForUser } = require('../../src/controllers/authController');
const { verifyToken } = require('../../src/utils/jwt');
const UserRepository = require('../../src/models/User');

describe('authController.findOrCreateUser', () => {
  let tenant;

  beforeEach(() => {
    tenant = resetWithTenant();
  });

  test('creates a new user on first login', () => {
    const user = findOrCreateUser({
      tenantId: tenant.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com',
      displayName: 'Jane Doe'
    });

    expect(user.id).toBeDefined();
    expect(user.tenantId).toBe(tenant.id);
    expect(UserRepository.listByTenant(tenant.id)).toHaveLength(1);
  });

  test('returns the same user on repeat login with same provider identity', () => {
    const first = findOrCreateUser({
      tenantId: tenant.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com'
    });

    const second = findOrCreateUser({
      tenantId: tenant.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com'
    });

    expect(second.id).toBe(first.id);
    expect(UserRepository.listByTenant(tenant.id)).toHaveLength(1);
  });

  test('links a different provider to an existing user by matching email', () => {
    const viaGoogle = findOrCreateUser({
      tenantId: tenant.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com'
    });

    const viaGithub = findOrCreateUser({
      tenantId: tenant.id,
      provider: 'github',
      providerId: 'gh-99',
      email: 'jane@example.com'
    });

    // Matched by email, so it's the same underlying user record.
    expect(viaGithub.id).toBe(viaGoogle.id);
    expect(UserRepository.listByTenant(tenant.id)).toHaveLength(1);
  });

  test('throws for an unknown tenant', () => {
    expect(() =>
      findOrCreateUser({
        tenantId: 'does-not-exist',
        provider: 'google',
        providerId: 'g-1',
        email: 'jane@example.com'
      })
    ).toThrow(/Unknown tenant/);
  });

  test('throws when tenantId is missing', () => {
    expect(() =>
      findOrCreateUser({ provider: 'google', providerId: 'g-1', email: 'jane@example.com' })
    ).toThrow(/tenantId is required/);
  });
});

describe('authController.issueTokenForUser', () => {
  let tenant;

  beforeEach(() => {
    tenant = resetWithTenant();
  });

  test('issues a JWT embedding userId and tenantId', () => {
    const user = findOrCreateUser({
      tenantId: tenant.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com'
    });

    const token = issueTokenForUser(user);
    const payload = verifyToken(token);

    expect(payload.userId).toBe(user.id);
    expect(payload.tenantId).toBe(tenant.id);
    expect(payload.email).toBe('jane@example.com');
  });
});
