import request from 'supertest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';
import { beforeAll, afterAll, afterEach, describe, it, expect } from 'vitest';
import { buildApp } from '../src/app';

let mongod: MongoMemoryServer;
const app = buildApp();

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

const validSignup = {
  firstName: 'Ada',
  lastName: 'Lovelace',
  email: 'ada@example.com',
  password: 'password123',
};

describe('POST /user/signup', () => {
  it('creates a user and returns a token', async () => {
    const response = await request(app).post('/user/signup').send(validSignup);

    expect(response.status).toBe(201);
    expect(response.body.result.email).toBe('ada@example.com');
    expect(response.body.token).toBeTruthy();
  });

  it('does not leak the password hash in the response', async () => {
    const response = await request(app).post('/user/signup').send(validSignup);

    expect(response.status).toBe(201);
    expect(response.body.result).not.toHaveProperty('password');
    expect(response.body.result._id).toBeTruthy();
    expect(response.body.result.email).toBe('ada@example.com');
  });

  it('rejects a duplicate email with 400 USER_EXISTS', async () => {
    await request(app).post('/user/signup').send(validSignup);
    const response = await request(app).post('/user/signup').send(validSignup);

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('USER_EXISTS');
  });

  it('rejects an invalid payload with 400 VALIDATION_ERROR', async () => {
    const response = await request(app).post('/user/signup').send({ email: 'not-an-email' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('POST /user/signin', () => {
  it('returns a token for correct credentials', async () => {
    await request(app).post('/user/signup').send(validSignup);

    const response = await request(app)
      .post('/user/signin')
      .send({ email: validSignup.email, password: validSignup.password });

    expect(response.status).toBe(200);
    expect(response.body.token).toBeTruthy();
  });

  it('does not leak the password hash in the response', async () => {
    await request(app).post('/user/signup').send(validSignup);

    const response = await request(app)
      .post('/user/signin')
      .send({ email: validSignup.email, password: validSignup.password });

    expect(response.status).toBe(200);
    expect(response.body.result).not.toHaveProperty('password');
    expect(response.body.result._id).toBeTruthy();
    expect(response.body.result.email).toBe(validSignup.email);
  });

  it('returns 400 INVALID_CREDENTIALS for the wrong password', async () => {
    await request(app).post('/user/signup').send(validSignup);

    const response = await request(app)
      .post('/user/signin')
      .send({ email: validSignup.email, password: 'wrong-password' });

    expect(response.status).toBe(400);
    expect(response.body.error.code).toBe('INVALID_CREDENTIALS');
  });

  it('returns 404 USER_NOT_FOUND for an unknown email', async () => {
    const response = await request(app)
      .post('/user/signin')
      .send({ email: 'nobody@example.com', password: 'password123' });

    expect(response.status).toBe(404);
    expect(response.body.error.code).toBe('USER_NOT_FOUND');
  });
});
