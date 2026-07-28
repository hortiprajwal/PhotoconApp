import express from 'express';
import request from 'supertest';
import { z } from 'zod';
import { describe, it, expect } from 'vitest';
import { validateBody } from '../src/middleware/validate';
import { errorHandler } from '../src/middleware/errorHandler';

function buildTestApp() {
  const app = express();
  app.use(express.json());

  const schema = z.object({ name: z.string().min(1) });

  app.post('/echo', validateBody(schema), (req, res) => {
    res.status(200).json({ received: req.body });
  });

  app.use(errorHandler);

  return app;
}

describe('validateBody', () => {
  it('passes the parsed body through and calls next on valid input', async () => {
    const response = await request(buildTestApp()).post('/echo').send({ name: 'Ada' });

    expect(response.status).toBe(200);
    expect(response.body.received).toEqual({ name: 'Ada' });
  });

  it('returns a 400 VALIDATION_ERROR on invalid input', async () => {
    const response = await request(buildTestApp()).post('/echo').send({ name: '' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});
