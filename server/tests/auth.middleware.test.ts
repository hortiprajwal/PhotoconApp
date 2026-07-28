import express from 'express';
import request from 'supertest';
import jwt from 'jsonwebtoken';
import { describe, it, expect } from 'vitest';
import { auth, AuthenticatedRequest } from '../src/middleware/auth';
import { errorHandler } from '../src/middleware/errorHandler';
import { env } from '../src/config/env';

function buildTestApp() {
  const app = express();

  app.get('/protected', auth, (req: AuthenticatedRequest, res) => {
    res.status(200).json({ userId: req.userId });
  });

  app.use(errorHandler);

  return app;
}

describe('auth middleware', () => {
  it('sets req.userId and calls next for a valid token', async () => {
    const token = jwt.sign({ id: 'user-123' }, env.JWT_SECRET);

    const response = await request(buildTestApp())
      .get('/protected')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(200);
    expect(response.body.userId).toBe('user-123');
  });

  it('returns 401 when no Authorization header is present', async () => {
    const response = await request(buildTestApp()).get('/protected');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('returns 401 for an invalid token instead of hanging', async () => {
    const response = await request(buildTestApp())
      .get('/protected')
      .set('Authorization', 'Bearer not-a-real-token');

    expect(response.status).toBe(401);
    expect(response.body.error.code).toBe('INVALID_TOKEN');
  });
});
