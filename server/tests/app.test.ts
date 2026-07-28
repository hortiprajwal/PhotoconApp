import request from 'supertest';
import { describe, it, expect } from 'vitest';
import { buildApp } from '../src/app';

describe('GET /', () => {
  it('returns a running message', async () => {
    const response = await request(buildApp()).get('/');

    expect(response.status).toBe(200);
    expect(response.text).toBe('APP IS RUNNING!');
  });
});
