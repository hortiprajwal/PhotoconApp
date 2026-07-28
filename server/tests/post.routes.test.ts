import request from 'supertest';
import mongoose from 'mongoose';
import jwt from 'jsonwebtoken';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { beforeAll, afterAll, afterEach, describe, it, expect, vi } from 'vitest';
import { env } from '../src/config/env';

vi.mock('../src/services/storage.service', () => ({
  uploadImage: vi.fn().mockResolvedValue('https://supabase.example/photo.png'),
}));

const { buildApp } = await import('../src/app');

let mongod: MongoMemoryServer;
const app = buildApp();
const token = jwt.sign({ id: 'user-1', email: 'user@example.com' }, env.JWT_SECRET);

beforeAll(async () => {
  mongod = await MongoMemoryServer.create();
  await mongoose.connect(mongod.getUri());
});

afterEach(async () => {
  await mongoose.connection.dropDatabase();
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongod.stop();
});

async function createTestPost(overrides: Partial<{ title: string; tags: string[] }> = {}) {
  return request(app)
    .post('/posts')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title: overrides.title ?? 'Sunset',
      message: 'A nice evening',
      tags: overrides.tags ?? ['nature'],
      image: 'data:image/png;base64,abc123',
    });
}

describe('POST /posts', () => {
  it('creates a post using the uploaded image URL', async () => {
    const response = await createTestPost();

    expect(response.status).toBe(201);
    expect(response.body.selectedFile).toBe('https://supabase.example/photo.png');
    expect(response.body.creator).toBe('user-1');
  });

  it('rejects an unauthenticated request with 401', async () => {
    const response = await request(app)
      .post('/posts')
      .send({ title: 'x', message: 'y', image: 'data:image/png;base64,abc' });

    expect(response.status).toBe(401);
  });
});

describe('GET /posts', () => {
  it('paginates results and gives each post a distinct createdAt', async () => {
    await createTestPost({ title: 'First' });
    await createTestPost({ title: 'Second' });

    const response = await request(app).get('/posts').query({ page: 1 });

    expect(response.status).toBe(200);
    expect(response.body.data).toHaveLength(2);
    expect(response.body.data[0].createdAt).not.toBe(response.body.data[1].createdAt);
  });
});

describe('GET /posts/search', () => {
  it('finds posts by tag', async () => {
    await createTestPost({ title: 'Mountains', tags: ['travel'] });
    await createTestPost({ title: 'City', tags: ['urban'] });

    const response = await request(app).get('/posts/search').query({ searchQuery: '', tags: 'travel' });

    expect(response.body.data).toHaveLength(1);
    expect(response.body.data[0].title).toBe('Mountains');
  });
});

describe('PATCH /posts/:id/likePost', () => {
  it('toggles a like on and back off', async () => {
    const created = await createTestPost();
    const postId = created.body._id;

    const liked = await request(app)
      .patch(`/posts/${postId}/likePost`)
      .set('Authorization', `Bearer ${token}`);
    expect(liked.body.likes).toContain('user-1');

    const unliked = await request(app)
      .patch(`/posts/${postId}/likePost`)
      .set('Authorization', `Bearer ${token}`);
    expect(unliked.body.likes).not.toContain('user-1');
  });
});

describe('POST /posts/:id/commentPost', () => {
  it('appends a comment', async () => {
    const created = await createTestPost();
    const postId = created.body._id;

    const response = await request(app).post(`/posts/${postId}/commentPost`).send({ value: 'Nice shot!' });

    expect(response.body.comments).toContain('Nice shot!');
  });
});

describe('DELETE /posts/:id', () => {
  it('deletes a post; a subsequent fetch 404s', async () => {
    const created = await createTestPost();
    const postId = created.body._id;

    await request(app).delete(`/posts/${postId}`).set('Authorization', `Bearer ${token}`);

    const response = await request(app).get(`/posts/${postId}`);
    expect(response.status).toBe(404);
  });

  it('returns 404 for a malformed id instead of a 500', async () => {
    const response = await request(app)
      .delete('/posts/not-a-valid-id')
      .set('Authorization', `Bearer ${token}`);

    expect(response.status).toBe(404);
  });
});
