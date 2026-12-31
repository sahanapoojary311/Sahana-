import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.js';

describe('VISTORA Express API Foundation', () => {
  const app = createApp();

  it('GET /api/health returns 200 and service metadata', async () => {
    const res = await request(app).get('/api/health');

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(res.body.data.service).toBe('vistora-api');
    expect(res.body.data.supabase).toBeDefined();
    expect(res.body.data.canonicalAppUrl).toBeDefined();
    expect(typeof res.body.data.integrations?.razorpayConfigured).toBe('boolean');
    expect(typeof res.body.data.integrations?.webhookSecretConfigured).toBe('boolean');
    expect(typeof res.body.data.integrations?.emailConfigured).toBe('boolean');
  });

  it('GET /api/auth/me rejects unauthenticated requests with 401', async () => {
    const res = await request(app).get('/api/auth/me');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  it('GET /api/unknown returns structured 404 envelope', async () => {
    const res = await request(app).get('/api/unknown-route');

    expect(res.status).toBe(404);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('ROUTE_NOT_FOUND');
  });
});
