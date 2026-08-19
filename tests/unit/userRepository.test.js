const { reset } = require('../../src/models/db');
const TenantRepository = require('../../src/models/Tenant');
const UserRepository = require('../../src/models/User');

describe('UserRepository', () => {
  let tenantA;
  let tenantB;

  beforeEach(() => {
    reset();
    tenantA = TenantRepository.create({ name: 'Tenant A', slug: 'tenant-a' });
    tenantB = TenantRepository.create({ name: 'Tenant B', slug: 'tenant-b' });
  });

  test('creates a user scoped to a tenant', () => {
    const user = UserRepository.create({
      tenantId: tenantA.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'Jane@Example.com',
      displayName: 'Jane'
    });

    expect(user.id).toBeDefined();
    expect(user.tenantId).toBe(tenantA.id);
    expect(user.email).toBe('jane@example.com'); // normalized
  });

  test('rejects creation when required fields are missing', () => {
    expect(() =>
      UserRepository.create({ tenantId: tenantA.id, provider: 'google', providerId: 'g-1' })
    ).toThrow(/required/);
  });

  test('finds a user by provider identity within a tenant', () => {
    const created = UserRepository.create({
      tenantId: tenantA.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com'
    });

    const found = UserRepository.findByProviderId(tenantA.id, 'google', 'g-1');
    expect(found).toEqual(created);
  });

  test('finds a user by email within a tenant', () => {
    const created = UserRepository.create({
      tenantId: tenantA.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com'
    });

    expect(UserRepository.findByEmail(tenantA.id, 'JANE@example.com')).toEqual(created);
  });

  test('same email/provider identity in two tenants creates two distinct users', () => {
    const userInA = UserRepository.create({
      tenantId: tenantA.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com'
    });

    const userInB = UserRepository.create({
      tenantId: tenantB.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com'
    });

    expect(userInA.id).not.toBe(userInB.id);
    expect(UserRepository.findByProviderId(tenantA.id, 'google', 'g-1').id).toBe(userInA.id);
    expect(UserRepository.findByProviderId(tenantB.id, 'google', 'g-1').id).toBe(userInB.id);
  });

  test('findById returns null when the user belongs to a different tenant', () => {
    const userInA = UserRepository.create({
      tenantId: tenantA.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com'
    });

    expect(UserRepository.findById(tenantB.id, userInA.id)).toBeNull();
    expect(UserRepository.findById(tenantA.id, userInA.id)).toEqual(userInA);
  });

  test('listByTenant only returns users for that tenant', () => {
    UserRepository.create({ tenantId: tenantA.id, provider: 'google', providerId: 'g-1', email: 'a@example.com' });
    UserRepository.create({ tenantId: tenantA.id, provider: 'google', providerId: 'g-2', email: 'b@example.com' });
    UserRepository.create({ tenantId: tenantB.id, provider: 'google', providerId: 'g-3', email: 'c@example.com' });

    expect(UserRepository.listByTenant(tenantA.id)).toHaveLength(2);
    expect(UserRepository.listByTenant(tenantB.id)).toHaveLength(1);
  });
});
