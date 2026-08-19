require('../helpers/setup');
const request = require('supertest');
const { reset } = require('../../src/models/db');
const TenantRepository = require('../../src/models/Tenant');
const UserRepository = require('../../src/models/User');
const { signToken } = require('../../src/utils/jwt');
const createApp = require('../../src/app');

const app = createApp();

describe('GET /health', () => {
  test('returns ok', async () => {
    const res = await request(app).get('/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });
});

describe('Tenant routes', () => {
  beforeEach(() => reset());

  test('POST /tenants creates a tenant', async () => {
    const res = await request(app).post('/tenants').send({ name: 'Acme Inc', slug: 'acme' });

    expect(res.status).toBe(201);
    expect(res.body.slug).toBe('acme');
  });

  test('POST /tenants rejects duplicate slug', async () => {
    await request(app).post('/tenants').send({ name: 'Acme Inc', slug: 'acme' });
    const res = await request(app).post('/tenants').send({ name: 'Acme 2', slug: 'acme' });

    expect(res.status).toBe(400);
  });

  test('GET /tenants/:idOrSlug returns 404 for unknown tenant', async () => {
    const res = await request(app).get('/tenants/ghost');
    expect(res.status).toBe(404);
  });

  test('GET /tenants/:idOrSlug finds by slug', async () => {
    await request(app).post('/tenants').send({ name: 'Acme Inc', slug: 'acme' });
    const res = await request(app).get('/tenants/acme');

    expect(res.status).toBe(200);
    expect(res.body.name).toBe('Acme Inc');
  });
});

describe('User routes (tenant + auth protected)', () => {
  let tenant;
  let user;
  let token;

  beforeEach(() => {
    reset();
    tenant = TenantRepository.create({ name: 'Acme Inc', slug: 'acme' });
    user = UserRepository.create({
      tenantId: tenant.id,
      provider: 'google',
      providerId: 'g-1',
      email: 'jane@example.com',
      displayName: 'Jane Doe'
    });
    token = signToken({ userId: user.id, tenantId: tenant.id, email: user.email });
  });

  test('rejects request with no tenant header', async () => {
    const res = await request(app).get('/users/me').set('Authorization', `Bearer ${token}`);
    expect(res.status).toBe(400);
  });

  test('rejects request with no auth token', async () => {
    const res = await request(app).get('/users/me').set('x-tenant-id', 'acme');
    expect(res.status).toBe(401);
  });

  test('rejects a token minted for a different tenant', async () => {
    const otherTenant = TenantRepository.create({ name: 'Other Co', slug: 'other' });
    const otherToken = signToken({ userId: user.id, tenantId: otherTenant.id });

    const res = await request(app)
      .get('/users/me')
      .set('x-tenant-id', 'acme')
      .set('Authorization', `Bearer ${otherToken}`);

    expect(res.status).toBe(403);
  });

  test('returns the current user with a valid tenant + token', async () => {
    const res = await request(app)
      .get('/users/me')
      .set('x-tenant-id', 'acme')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.id).toBe(user.id);
    expect(res.body.email).toBe('jane@example.com');
  });

  test('lists users scoped to the tenant', async () => {
    const res = await request(app)
      .get('/users')
      .set('x-tenant-id', 'acme')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body).toHaveLength(1);
  });
});

describe('Auth routes', () => {
  beforeEach(() => reset());

  test('GET /auth/:provider without ?tenant returns 400', async () => {
    const res = await request(app).get('/auth/google');
    expect(res.status).toBe(400);
  });

  test('GET /auth/:provider with unknown tenant returns 400', async () => {
    const res = await request(app).get('/auth/google?tenant=ghost');
    expect(res.status).toBe(400);
  });

  test('GET /auth/:provider for unsupported provider returns 404', async () => {
    await request(app).post('/tenants').send({ name: 'Acme Inc', slug: 'acme' });
    const res = await request(app).get('/auth/facebook?tenant=acme');
    expect(res.status).toBe(404);
  });
});
