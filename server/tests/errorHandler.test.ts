import express from 'express';
import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { errorHandler } from '../src/middleware/errorHandler';
import { AppError } from '../src/errors/AppError';

function buildTestApp() {
  const app = express();

  app.get('/known-error', () => {
    throw new AppError('Post not found', 404, 'POST_NOT_FOUND');
  });

  app.get('/unknown-error', () => {
    throw new Error('boom');
  });

  app.use(errorHandler);

  return app;
}

describe('errorHandler', () => {
  it('formats a known AppError with its status code and code', async () => {
    const response = await request(buildTestApp()).get('/known-error');

    expect(response.status).toBe(404);
    expect(response.body).toEqual({ error: { message: 'Post not found', code: 'POST_NOT_FOUND' } });
  });

  it('formats an unknown error as a generic 500', async () => {
    const response = await request(buildTestApp()).get('/unknown-error');

    expect(response.status).toBe(500);
    expect(response.body.error.code).toBe('INTERNAL_ERROR');
  });
});
