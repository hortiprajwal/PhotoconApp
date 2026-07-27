# Server Foundation Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Modernize the PhotoconApp Express/MongoDB server (TypeScript, layered folder structure, Supabase Storage, updated dependencies, centralized error handling and validation) while preserving all existing behavior (auth, post CRUD, likes, comments, search, pagination), as the foundation later plans (client modernization, Google Login, AI Photo Journal Agent) build on.

**Architecture:** The existing flat `routes/controllers/models` JS server is rewritten in TypeScript with a layered structure (`routes → controllers → services → models`), plus new `config`, `middleware`, `errors`, `schemas`, and `utils` layers. Images move from base64-in-MongoDB to Supabase Storage (URL-only in MongoDB). Express app assembly is split from the entry point (`app.ts` vs `index.ts`) so tests can exercise the app without a real DB/network connection.

**Tech Stack:** Express 4 + TypeScript (run directly via `tsx`, no separate compile step needed for dev/start), Mongoose 8, Zod for validation, `@supabase/supabase-js` for image storage, Vitest + Supertest + `mongodb-memory-server` for testing.

## Global Constraints

- TypeScript across the server, `strict: true`.
- Mongoose upgraded 5 → 8; `jsonwebtoken` upgraded 8 → 9.
- Centralized Express error-handling middleware returns the shape `{ error: { message, code } }` for every error response.
- Request validation happens via Zod at route boundaries (not ad hoc checks inside controllers).
- Supabase Storage replaces base64-in-MongoDB for images. Only the Storage module is used — no Supabase Postgres/Auth adoption.
- Server folder structure is layered: `routes/`, `controllers/`, `services/`, `models/`, `middleware/`, `config/`, `errors/`, `schemas/`, `utils/`. (`agents/` and `jobs/` are added in the later AI Photo Journal Agent plan — do not create them here.)
- Tests use Vitest + Supertest; external services (Supabase) are mocked in unit/integration tests — no real network calls during `npm test`.

---

### Task 1: TypeScript/Vitest tooling, environment config, and gitignore

**Files:**
- Create: `server/tsconfig.json`
- Create: `server/vitest.config.ts`
- Create: `server/tests/setup.ts`
- Create: `server/tests/config/env.test.ts`
- Create: `server/src/config/env.ts`
- Create: `server/.env.example`
- Create: `.gitignore` (repo root — none currently exists)
- Modify: `server/package.json`

**Interfaces:**
- Produces: `loadEnv(source?: NodeJS.ProcessEnv): Env` — a function that validates and returns typed env config, throwing `Error` with a message naming the missing/invalid key(s) on failure. `export const env: Env` — an eagerly-loaded singleton built from `process.env`, used by every later task that needs config (`env.JWT_SECRET`, `env.MONGO_URI`, `env.SUPABASE_URL`, `env.SUPABASE_SERVICE_KEY`, `env.SUPABASE_BUCKET`, `env.PORT`).

- [ ] **Step 1: Write the failing test for `loadEnv`**

Create `server/tests/config/env.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { loadEnv } from '../../src/config/env';

describe('loadEnv', () => {
  const validEnv = {
    MONGO_URI: 'mongodb://localhost:27017/test',
    JWT_SECRET: 'test-secret',
    SUPABASE_URL: 'https://example.supabase.co',
    SUPABASE_SERVICE_KEY: 'service-key',
  };

  it('returns typed config when all required vars are present, with defaults filled in', () => {
    const result = loadEnv(validEnv);

    expect(result.MONGO_URI).toBe(validEnv.MONGO_URI);
    expect(result.PORT).toBe(5000);
    expect(result.SUPABASE_BUCKET).toBe('photocon-images');
  });

  it('throws naming JWT_SECRET when it is missing', () => {
    const { JWT_SECRET, ...rest } = validEnv;
    expect(() => loadEnv(rest)).toThrow(/JWT_SECRET/);
  });

  it('throws naming MONGO_URI when it is missing', () => {
    const { MONGO_URI, ...rest } = validEnv;
    expect(() => loadEnv(rest)).toThrow(/MONGO_URI/);
  });
});
```

- [ ] **Step 2: Install dependencies and add tooling config**

Replace `server/package.json` in full:

```json
{
  "name": "photoconapp-server",
  "version": "1.0.0",
  "description": "",
  "main": "src/index.ts",
  "type": "module",
  "scripts": {
    "dev": "tsx watch src/index.ts",
    "build": "tsc",
    "start": "tsx src/index.ts",
    "test": "vitest run",
    "test:watch": "vitest"
  },
  "author": "",
  "license": "ISC",
  "dependencies": {
    "@supabase/supabase-js": "^2.45.4",
    "bcryptjs": "^2.4.3",
    "cors": "^2.8.5",
    "dotenv": "^16.4.5",
    "express": "^4.21.2",
    "jsonwebtoken": "^9.0.2",
    "mongoose": "^8.9.0",
    "zod": "^3.23.8"
  },
  "devDependencies": {
    "@types/bcryptjs": "^2.4.6",
    "@types/cors": "^2.8.17",
    "@types/express": "^4.17.21",
    "@types/jsonwebtoken": "^9.0.7",
    "@types/node": "^22.9.0",
    "@types/supertest": "^6.0.2",
    "mongodb-memory-server": "^10.1.2",
    "supertest": "^7.0.0",
    "tsx": "^4.19.2",
    "typescript": "^5.6.3",
    "vitest": "^2.1.4"
  }
}
```

Create `server/tsconfig.json`:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ESNext",
    "moduleResolution": "Bundler",
    "lib": ["ES2022"],
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "forceConsistentCasingInFileNames": true,
    "resolveJsonModule": true,
    "outDir": "dist",
    "rootDir": "src"
  },
  "include": ["src", "tests"]
}
```

Create `server/vitest.config.ts`:

```ts
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    setupFiles: ['./tests/setup.ts'],
    testTimeout: 20000,
  },
});
```

Create `server/tests/setup.ts` (fills in dummy env vars before any test module imports `src/config/env.ts`, since `env` is loaded eagerly at import time):

```ts
process.env.MONGO_URI ??= 'mongodb://localhost:27017/test';
process.env.JWT_SECRET ??= 'test-secret';
process.env.SUPABASE_URL ??= 'https://example.supabase.co';
process.env.SUPABASE_SERVICE_KEY ??= 'test-service-key';
```

Create `server/.env.example`:

```
PORT=5000
MONGO_URI=mongodb+srv://<user>:<password>@<cluster>/photocon
JWT_SECRET=replace-with-a-long-random-string
SUPABASE_URL=https://<project-ref>.supabase.co
SUPABASE_SERVICE_KEY=<service-role-key>
SUPABASE_BUCKET=photocon-images
```

Create `.gitignore` at the repo root (none exists currently):

```
node_modules/
dist/
.env
.superpowers/
```

Run: `cd server && npm install`

- [ ] **Step 3: Run the test to verify it fails**

Run: `cd server && npx vitest run tests/config/env.test.ts`
Expected: FAIL — `src/config/env.ts` does not exist yet.

- [ ] **Step 4: Implement `loadEnv` and the `env` singleton**

Create `server/src/config/env.ts`:

```ts
import { z } from 'zod';

const envSchema = z.object({
  PORT: z.coerce.number().default(5000),
  MONGO_URI: z.string().min(1, 'MONGO_URI is required'),
  JWT_SECRET: z.string().min(1, 'JWT_SECRET is required'),
  SUPABASE_URL: z.string().min(1, 'SUPABASE_URL is required'),
  SUPABASE_SERVICE_KEY: z.string().min(1, 'SUPABASE_SERVICE_KEY is required'),
  SUPABASE_BUCKET: z.string().default('photocon-images'),
});

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: NodeJS.ProcessEnv = process.env): Env {
  const result = envSchema.safeParse(source);

  if (!result.success) {
    const message = result.error.issues.map((issue) => issue.message).join(', ');
    throw new Error(`Invalid environment configuration: ${message}`);
  }

  return result.data;
}

export const env = loadEnv();
```

- [ ] **Step 5: Run the test to verify it passes**

Run: `cd server && npx vitest run tests/config/env.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 6: Commit**

```bash
git add server/package.json server/tsconfig.json server/vitest.config.ts server/tests/setup.ts server/tests/config/env.test.ts server/src/config/env.ts server/.env.example .gitignore
git commit -m "feat(server): add TypeScript/Vitest tooling and validated env config"
```

---

### Task 2: Error handling foundation and app assembly skeleton

**Files:**
- Create: `server/src/errors/AppError.ts`
- Create: `server/src/utils/catchAsync.ts`
- Create: `server/src/middleware/errorHandler.ts`
- Create: `server/src/app.ts`
- Create: `server/tests/errorHandler.test.ts`
- Create: `server/tests/catchAsync.test.ts`
- Create: `server/tests/app.test.ts`

**Interfaces:**
- Consumes: nothing from Task 1 directly (this task's code has no runtime dependency on `env`, only the test tooling from Task 1).
- Produces: `class AppError extends Error` with `(message: string, statusCode: number, code: string)` constructor and public `statusCode`/`code` fields — every later service/controller throws this for expected error conditions. `catchAsync(handler)` — wraps an async Express handler so rejected promises are forwarded to `next(err)` (Express 4 does not do this automatically). `errorHandler` — Express error middleware, must be mounted last. `buildApp(): Express` — assembles and returns the Express app (routes are added to it by later tasks); does not call `.listen()`.

- [ ] **Step 1: Write the failing tests**

Create `server/tests/errorHandler.test.ts`:

```ts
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
```

Create `server/tests/catchAsync.test.ts`:

```ts
import { describe, it, expect, vi } from 'vitest';
import { catchAsync } from '../src/utils/catchAsync';

describe('catchAsync', () => {
  it('forwards a rejected promise error to next', async () => {
    const error = new Error('boom');
    const handler = catchAsync(async () => {
      throw error;
    });
    const next = vi.fn();

    await handler({} as any, {} as any, next);

    expect(next).toHaveBeenCalledWith(error);
  });

  it('does not call next when the handler resolves', async () => {
    const handler = catchAsync(async () => {});
    const next = vi.fn();

    await handler({} as any, {} as any, next);

    expect(next).not.toHaveBeenCalled();
  });
});
```

Create `server/tests/app.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the tests to verify they fail**

Run: `cd server && npx vitest run tests/errorHandler.test.ts tests/catchAsync.test.ts tests/app.test.ts`
Expected: FAIL — none of the source files exist yet.

- [ ] **Step 3: Implement `AppError`, `catchAsync`, `errorHandler`, and `buildApp`**

Create `server/src/errors/AppError.ts`:

```ts
export class AppError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number,
    public readonly code: string
  ) {
    super(message);
    this.name = 'AppError';
  }
}
```

Create `server/src/utils/catchAsync.ts`:

```ts
import { NextFunction, Request, Response } from 'express';

type AsyncHandler = (req: Request, res: Response, next: NextFunction) => Promise<void>;

export function catchAsync(handler: AsyncHandler) {
  return (req: Request, res: Response, next: NextFunction) => {
    handler(req, res, next).catch(next);
  };
}
```

Create `server/src/middleware/errorHandler.ts`:

```ts
import { NextFunction, Request, Response } from 'express';
import { AppError } from '../errors/AppError';

export function errorHandler(err: unknown, _req: Request, res: Response, _next: NextFunction) {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({ error: { message: err.message, code: err.code } });
    return;
  }

  console.error(err);
  res.status(500).json({ error: { message: 'Something went wrong', code: 'INTERNAL_ERROR' } });
}
```

Create `server/src/app.ts`:

```ts
import express from 'express';
import cors from 'cors';
import { errorHandler } from './middleware/errorHandler';

export function buildApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ limit: '1mb', extended: true }));

  app.get('/', (_req, res) => {
    res.send('APP IS RUNNING!');
  });

  // NOTE: feature routers are mounted here by later tasks, always BEFORE errorHandler.

  app.use(errorHandler);

  return app;
}
```

- [ ] **Step 4: Run the tests to verify they pass**

Run: `cd server && npx vitest run tests/errorHandler.test.ts tests/catchAsync.test.ts tests/app.test.ts`
Expected: PASS (4 tests)

- [ ] **Step 5: Commit**

```bash
git add server/src/errors server/src/utils/catchAsync.ts server/src/middleware/errorHandler.ts server/src/app.ts server/tests/errorHandler.test.ts server/tests/catchAsync.test.ts server/tests/app.test.ts
git commit -m "feat(server): add AppError, catchAsync, centralized error handler, and app skeleton"
```

---

### Task 3: Request validation middleware (Zod)

**Files:**
- Create: `server/src/middleware/validate.ts`
- Create: `server/tests/validate.test.ts`

**Interfaces:**
- Consumes: `AppError` from Task 2 (`server/src/errors/AppError.ts`).
- Produces: `validateBody(schema: ZodSchema)` — returns Express middleware that parses `req.body` against `schema`; on success replaces `req.body` with the parsed (typed, defaulted) value and calls `next()`; on failure calls `next(new AppError(message, 400, 'VALIDATION_ERROR'))`. Later tasks (5, 7, 8) use this on every mutating route.

- [ ] **Step 1: Write the failing test**

Create `server/tests/validate.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd server && npx vitest run tests/validate.test.ts`
Expected: FAIL — `src/middleware/validate.ts` does not exist yet.

- [ ] **Step 3: Implement `validateBody`**

Create `server/src/middleware/validate.ts`:

```ts
import { NextFunction, Request, Response } from 'express';
import { ZodSchema } from 'zod';
import { AppError } from '../errors/AppError';

export function validateBody(schema: ZodSchema) {
  return (req: Request, _res: Response, next: NextFunction) => {
    const result = schema.safeParse(req.body);

    if (!result.success) {
      const message = result.error.issues
        .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
        .join(', ');
      next(new AppError(message, 400, 'VALIDATION_ERROR'));
      return;
    }

    req.body = result.data;
    next();
  };
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd server && npx vitest run tests/validate.test.ts`
Expected: PASS (2 tests)

- [ ] **Step 5: Commit**

```bash
git add server/src/middleware/validate.ts server/tests/validate.test.ts
git commit -m "feat(server): add Zod request validation middleware"
```

---

### Task 4: User model and auth middleware

**Files:**
- Create: `server/src/models/user.model.ts`
- Create: `server/src/middleware/auth.ts`
- Create: `server/tests/auth.middleware.test.ts`
- Delete: `server/models/user.js`, `server/middleware/auth.js` (superseded — delete now since nothing still imports them after this task)

**Interfaces:**
- Consumes: `env` from Task 1, `AppError` from Task 2.
- Produces: `interface IUser { name, email, password?, googleId? }` and `UserModel` (Mongoose model, collection name `'User'`, unchanged from before). `interface AuthenticatedRequest extends Request { userId?: string }` and `auth` middleware — sets `req.userId` from a valid Bearer JWT or calls `next(new AppError(...))` with 401. Later tasks (5, 8) import both.

This also fixes a real bug in the original `middleware/auth.js`: on an invalid/expired token, the old code caught the error and only `console.log`'d it — it never called `next()` or sent a response, so the request would hang forever. The rewrite always resolves the request (success or a 401).

- [ ] **Step 1: Write the failing test**

Create `server/tests/auth.middleware.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd server && npx vitest run tests/auth.middleware.test.ts`
Expected: FAIL — `src/middleware/auth.ts` does not exist yet.

- [ ] **Step 3: Implement the user model and auth middleware**

Create `server/src/models/user.model.ts`:

```ts
import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  name: string;
  email: string;
  password?: string;
  googleId?: string;
}

const userSchema = new Schema<IUser>({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password: { type: String },
  googleId: { type: String },
});

export const UserModel = mongoose.model<IUser>('User', userSchema);
```

Create `server/src/middleware/auth.ts`:

```ts
import { NextFunction, Request, Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';

export interface AuthenticatedRequest extends Request {
  userId?: string;
}

export function auth(req: AuthenticatedRequest, _res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;

  if (!authHeader) {
    next(new AppError('Authentication required', 401, 'UNAUTHENTICATED'));
    return;
  }

  const token = authHeader.split(' ')[1];

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as { id: string };
    req.userId = decoded.id;
    next();
  } catch {
    next(new AppError('Invalid or expired token', 401, 'INVALID_TOKEN'));
  }
}
```

Delete `server/models/user.js` and `server/middleware/auth.js` (the old JS versions — nothing imports them anymore once Task 5 switches the routes over; safe to delete now since no other code references them yet outside the soon-to-be-replaced `server/controllers/user.js` and `server/routes/user.js`, which Task 5 replaces).

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd server && npx vitest run tests/auth.middleware.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add server/src/models/user.model.ts server/src/middleware/auth.ts server/tests/auth.middleware.test.ts
git rm server/models/user.js server/middleware/auth.js
git commit -m "feat(server): add TypeScript user model and fix auth middleware hang-on-invalid-token bug"
```

---

### Task 5: User signup/signin (schema, service, controller, routes) wired into the app

**Files:**
- Create: `server/src/schemas/user.schema.ts`
- Create: `server/src/services/user.service.ts`
- Create: `server/src/controllers/user.controller.ts`
- Create: `server/src/routes/user.routes.ts`
- Modify: `server/src/app.ts`
- Create: `server/tests/user.routes.test.ts`
- Delete: `server/controllers/user.js`, `server/routes/user.js`

**Interfaces:**
- Consumes: `UserModel`/`IUser` (Task 4), `env` (Task 1), `AppError` (Task 2), `catchAsync` (Task 2), `validateBody` (Task 3), `buildApp` (Task 2, modified here).
- Produces: `signupSchema`, `signinSchema` (Zod), `SignupInput`/`SigninInput` types. `userService.signup(input): Promise<{ user, token }>`, `userService.signin(input): Promise<{ user, token }>` — later reused by the Google Login plan for issuing the same JWT shape. Mounted at `POST /user/signup`, `POST /user/signin`.

- [ ] **Step 1: Write the failing test**

Create `server/tests/user.routes.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd server && npx vitest run tests/user.routes.test.ts`
Expected: FAIL — routes not mounted yet / source files missing.

- [ ] **Step 3: Implement schema, service, controller, routes, and mount them**

Create `server/src/schemas/user.schema.ts`:

```ts
import { z } from 'zod';

export const signupSchema = z.object({
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  email: z.string().email(),
  password: z.string().min(6),
});

export const signinSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export type SignupInput = z.infer<typeof signupSchema>;
export type SigninInput = z.infer<typeof signinSchema>;
```

Create `server/src/services/user.service.ts`:

```ts
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { UserModel } from '../models/user.model';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';
import { SigninInput, SignupInput } from '../schemas/user.schema';

function issueToken(userId: string, email: string) {
  return jwt.sign({ id: userId, email }, env.JWT_SECRET, { expiresIn: '1h' });
}

export async function signup(input: SignupInput) {
  const existing = await UserModel.findOne({ email: input.email });

  if (existing) {
    throw new AppError('User already exists', 400, 'USER_EXISTS');
  }

  const hashedPassword = await bcrypt.hash(input.password, 12);
  const user = await UserModel.create({
    email: input.email,
    password: hashedPassword,
    name: `${input.firstName} ${input.lastName}`,
  });

  return { user, token: issueToken(user.id, user.email) };
}

export async function signin(input: SigninInput) {
  const user = await UserModel.findOne({ email: input.email });

  if (!user || !user.password) {
    throw new AppError("User doesn't exist", 404, 'USER_NOT_FOUND');
  }

  const isPasswordCorrect = await bcrypt.compare(input.password, user.password);

  if (!isPasswordCorrect) {
    throw new AppError('Invalid credentials', 400, 'INVALID_CREDENTIALS');
  }

  return { user, token: issueToken(user.id, user.email) };
}
```

Create `server/src/controllers/user.controller.ts`:

```ts
import { Response } from 'express';
import { Request } from 'express';
import { catchAsync } from '../utils/catchAsync';
import * as userService from '../services/user.service';

export const postSignup = catchAsync(async (req: Request, res: Response) => {
  const { user, token } = await userService.signup(req.body);
  res.status(201).json({ result: user, token });
});

export const postSignin = catchAsync(async (req: Request, res: Response) => {
  const { user, token } = await userService.signin(req.body);
  res.status(200).json({ result: user, token });
});
```

Create `server/src/routes/user.routes.ts`:

```ts
import { Router } from 'express';
import { postSignin, postSignup } from '../controllers/user.controller';
import { validateBody } from '../middleware/validate';
import { signinSchema, signupSchema } from '../schemas/user.schema';

const router = Router();

router.post('/signup', validateBody(signupSchema), postSignup);
router.post('/signin', validateBody(signinSchema), postSignin);

export default router;
```

Modify `server/src/app.ts` — add the import and mount the router before `errorHandler`:

```ts
import express from 'express';
import cors from 'cors';
import { errorHandler } from './middleware/errorHandler';
import userRoutes from './routes/user.routes';

export function buildApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '1mb' }));
  app.use(express.urlencoded({ limit: '1mb', extended: true }));

  app.get('/', (_req, res) => {
    res.send('APP IS RUNNING!');
  });

  app.use('/user', userRoutes);

  // NOTE: feature routers are mounted here by later tasks, always BEFORE errorHandler.

  app.use(errorHandler);

  return app;
}
```

Delete `server/controllers/user.js` and `server/routes/user.js` (superseded).

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd server && npx vitest run tests/user.routes.test.ts`
Expected: PASS (6 tests)

- [ ] **Step 5: Run the full test suite to check for regressions**

Run: `cd server && npm test`
Expected: PASS (all tests from Tasks 1–5)

- [ ] **Step 6: Commit**

```bash
git add server/src/schemas/user.schema.ts server/src/services/user.service.ts server/src/controllers/user.controller.ts server/src/routes/user.routes.ts server/src/app.ts server/tests/user.routes.test.ts
git rm server/controllers/user.js server/routes/user.js
git commit -m "feat(server): rebuild signup/signin as TypeScript service/controller/routes"
```

---

### Task 6: Supabase Storage service

**Files:**
- Create: `server/src/config/supabase.ts`
- Create: `server/src/services/storage.service.ts`
- Create: `server/tests/storage.service.test.ts`

**Interfaces:**
- Consumes: `env` (Task 1), `AppError` (Task 2).
- Produces: `uploadImage(dataUrl: string): Promise<string>` — decodes a `data:image/<ext>;base64,<data>` string, uploads it to the configured Supabase bucket under a random filename, and returns the public URL. Throws `AppError('...', 400, 'INVALID_IMAGE')` for a malformed data URL, or `AppError('...', 502, 'UPLOAD_FAILED')` if Supabase returns an error. Task 8's post service calls this directly.

- [ ] **Step 1: Write the failing test**

Create `server/tests/storage.service.test.ts`:

```ts
import { describe, it, expect, vi, beforeEach } from 'vitest';

const { uploadMock, getPublicUrlMock } = vi.hoisted(() => ({
  uploadMock: vi.fn(),
  getPublicUrlMock: vi.fn(),
}));

vi.mock('@supabase/supabase-js', () => ({
  createClient: () => ({
    storage: {
      from: () => ({
        upload: uploadMock,
        getPublicUrl: getPublicUrlMock,
      }),
    },
  }),
}));

const { uploadImage } = await import('../src/services/storage.service');

const validImage = `data:image/png;base64,${Buffer.from('fake-image-bytes').toString('base64')}`;

describe('uploadImage', () => {
  beforeEach(() => {
    uploadMock.mockReset();
    getPublicUrlMock.mockReset();
  });

  it('uploads the decoded buffer and returns the public URL', async () => {
    uploadMock.mockResolvedValue({ error: null });
    getPublicUrlMock.mockReturnValue({ data: { publicUrl: 'https://supabase.example/photo.png' } });

    const url = await uploadImage(validImage);

    expect(url).toBe('https://supabase.example/photo.png');
    expect(uploadMock).toHaveBeenCalledOnce();
  });

  it('throws AppError for a malformed data URL', async () => {
    await expect(uploadImage('not-a-data-url')).rejects.toThrow('Invalid image format');
  });

  it('throws AppError when the Supabase upload call returns an error', async () => {
    uploadMock.mockResolvedValue({ error: { message: 'bucket not found' } });

    await expect(uploadImage(validImage)).rejects.toThrow('Image upload failed');
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd server && npx vitest run tests/storage.service.test.ts`
Expected: FAIL — `src/services/storage.service.ts` does not exist yet.

- [ ] **Step 3: Implement the Supabase client and storage service**

Create `server/src/config/supabase.ts`:

```ts
import { createClient } from '@supabase/supabase-js';
import { env } from './env';

export const supabase = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY);
```

Create `server/src/services/storage.service.ts`:

```ts
import { randomUUID } from 'crypto';
import { supabase } from '../config/supabase';
import { env } from '../config/env';
import { AppError } from '../errors/AppError';

function parseBase64Image(dataUrl: string): { buffer: Buffer; extension: string } {
  const match = dataUrl.match(/^data:image\/(\w+);base64,(.+)$/);

  if (!match) {
    throw new AppError('Invalid image format', 400, 'INVALID_IMAGE');
  }

  const [, extension, base64Data] = match;
  return { buffer: Buffer.from(base64Data, 'base64'), extension };
}

export async function uploadImage(dataUrl: string): Promise<string> {
  const { buffer, extension } = parseBase64Image(dataUrl);
  const path = `${randomUUID()}.${extension}`;

  const { error } = await supabase.storage.from(env.SUPABASE_BUCKET).upload(path, buffer, {
    contentType: `image/${extension}`,
  });

  if (error) {
    throw new AppError(`Image upload failed: ${error.message}`, 502, 'UPLOAD_FAILED');
  }

  const { data } = supabase.storage.from(env.SUPABASE_BUCKET).getPublicUrl(path);

  return data.publicUrl;
}
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd server && npx vitest run tests/storage.service.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add server/src/config/supabase.ts server/src/services/storage.service.ts server/tests/storage.service.test.ts
git commit -m "feat(server): add Supabase Storage upload service"
```

---

### Task 7: Post model and Zod schemas

**Files:**
- Create: `server/src/models/post.model.ts`
- Create: `server/src/schemas/post.schema.ts`
- Create: `server/tests/post.schema.test.ts`
- Delete: `server/models/postMessage.js`

**Interfaces:**
- Produces: `interface IPost` and `PostModel` (Mongoose model, collection name `'PostMessage'`, unchanged). `createPostSchema`, `updatePostSchema`, `commentSchema` (Zod) and `CreatePostInput`, `UpdatePostInput`, `CommentInput` types — consumed by Task 8's routes/service.

This also fixes a real bug in the original `models/postMessage.js`: `createdAt: { type: Date, default: new Date() }` evaluated `new Date()` once at schema-definition time, so every post without an explicit `createdAt` got the **same** timestamp (whenever the server process started). The rewrite uses a default **factory** (`default: () => new Date()`), which Mongoose calls per-document.

- [ ] **Step 1: Write the failing test**

Create `server/tests/post.schema.test.ts`:

```ts
import { describe, it, expect } from 'vitest';
import { createPostSchema, commentSchema } from '../src/schemas/post.schema';

describe('createPostSchema', () => {
  it('parses a valid payload and defaults tags to an empty array', () => {
    const result = createPostSchema.parse({
      title: 'Sunset',
      message: 'A nice evening',
      image: 'data:image/png;base64,abc123',
    });

    expect(result.tags).toEqual([]);
  });

  it('rejects a payload missing a title', () => {
    expect(() =>
      createPostSchema.parse({ message: 'A nice evening', image: 'data:image/png;base64,abc123' })
    ).toThrow();
  });
});

describe('commentSchema', () => {
  it('rejects an empty comment value', () => {
    expect(() => commentSchema.parse({ value: '' })).toThrow();
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd server && npx vitest run tests/post.schema.test.ts`
Expected: FAIL — `src/schemas/post.schema.ts` does not exist yet.

- [ ] **Step 3: Implement the post model and schemas**

Create `server/src/models/post.model.ts`:

```ts
import mongoose, { Document, Schema } from 'mongoose';

export interface IPost extends Document {
  title: string;
  message: string;
  name?: string;
  creator: string;
  tags: string[];
  selectedFile: string;
  likes: string[];
  comments: string[];
  createdAt: Date;
}

const postSchema = new Schema<IPost>({
  title: { type: String, required: true },
  message: { type: String, required: true },
  name: String,
  creator: { type: String, required: true },
  tags: { type: [String], default: [] },
  selectedFile: { type: String, required: true },
  likes: { type: [String], default: [] },
  comments: { type: [String], default: [] },
  createdAt: { type: Date, default: () => new Date() },
});

export const PostModel = mongoose.model<IPost>('PostMessage', postSchema);
```

Create `server/src/schemas/post.schema.ts`:

```ts
import { z } from 'zod';

export const createPostSchema = z.object({
  title: z.string().min(1),
  message: z.string().min(1),
  name: z.string().optional(),
  tags: z.array(z.string()).default([]),
  image: z.string().min(1, 'image is required'),
});

export const updatePostSchema = z.object({
  title: z.string().min(1),
  message: z.string().min(1),
  tags: z.array(z.string()).default([]),
});

export const commentSchema = z.object({
  value: z.string().min(1),
});

export type CreatePostInput = z.infer<typeof createPostSchema>;
export type UpdatePostInput = z.infer<typeof updatePostSchema>;
export type CommentInput = z.infer<typeof commentSchema>;
```

Delete `server/models/postMessage.js` (superseded).

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd server && npx vitest run tests/post.schema.test.ts`
Expected: PASS (3 tests)

- [ ] **Step 5: Commit**

```bash
git add server/src/models/post.model.ts server/src/schemas/post.schema.ts server/tests/post.schema.test.ts
git rm server/models/postMessage.js
git commit -m "feat(server): add TypeScript post model and Zod schemas, fix shared-createdAt bug"
```

---

### Task 8: Post service/controller/routes (CRUD, search, pagination, likes, comments) wired into the app

**Files:**
- Create: `server/src/services/post.service.ts`
- Create: `server/src/controllers/post.controller.ts`
- Create: `server/src/routes/post.routes.ts`
- Modify: `server/src/app.ts`
- Create: `server/tests/post.routes.test.ts`
- Delete: `server/controllers/posts.js`, `server/routes/posts.js`

**Interfaces:**
- Consumes: `PostModel`/`IPost` (Task 7), `createPostSchema`/`updatePostSchema`/`commentSchema` (Task 7), `uploadImage` (Task 6), `auth`/`AuthenticatedRequest` (Task 4), `AppError`/`catchAsync` (Task 2), `validateBody` (Task 3), `buildApp` (Task 2/5, modified here).
- Produces: `postService.{getPosts, searchPosts, getPostsByCreator, getPost, createPost, updatePost, deletePost, toggleLike, addComment}` — the AI Photo Journal Agent plan's `searchPosts` tool reuses `postService.searchPosts`/`getPostsByCreator` query patterns. Mounted at `GET/POST/PATCH/DELETE /posts...` (paths unchanged from the original API).

This also fixes a real bug: the original `updatePost`/`deletePost`/`likePost` controllers manually checked `mongoose.Types.ObjectId.isValid(id)` before querying; the rewrite keeps that check (via `assertValidId`) so a malformed id still returns a clean `404` instead of an unhandled `CastError` bubbling up as a generic `500`.

- [ ] **Step 1: Write the failing test**

Create `server/tests/post.routes.test.ts`:

```ts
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
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd server && npx vitest run tests/post.routes.test.ts`
Expected: FAIL — routes not mounted yet / source files missing.

- [ ] **Step 3: Implement the post service, controller, routes, and mount them**

Create `server/src/services/post.service.ts`:

```ts
import mongoose from 'mongoose';
import { PostModel } from '../models/post.model';
import { AppError } from '../errors/AppError';
import { uploadImage } from './storage.service';
import { CreatePostInput, UpdatePostInput } from '../schemas/post.schema';

const PAGE_LIMIT = 9;

function assertValidId(id: string) {
  if (!mongoose.Types.ObjectId.isValid(id)) {
    throw new AppError(`No post with id: ${id}`, 404, 'INVALID_ID');
  }
}

export async function getPosts(page: number) {
  const startIndex = (page - 1) * PAGE_LIMIT;
  const total = await PostModel.countDocuments({});
  const posts = await PostModel.find().sort({ _id: -1 }).limit(PAGE_LIMIT).skip(startIndex);

  return { data: posts, currentPage: page, numberOfPages: Math.ceil(total / PAGE_LIMIT) };
}

export async function searchPosts(searchQuery: string, tags: string[]) {
  const title = new RegExp(searchQuery, 'i');
  return PostModel.find({ $or: [{ title }, { tags: { $in: tags } }] });
}

export async function getPostsByCreator(name: string) {
  return PostModel.find({ name });
}

export async function getPost(id: string) {
  assertValidId(id);
  const post = await PostModel.findById(id);

  if (!post) {
    throw new AppError(`No post with id: ${id}`, 404, 'POST_NOT_FOUND');
  }

  return post;
}

export async function createPost(input: CreatePostInput, creator: string) {
  const selectedFile = await uploadImage(input.image);

  return PostModel.create({
    title: input.title,
    message: input.message,
    name: input.name,
    tags: input.tags,
    creator,
    selectedFile,
  });
}

export async function updatePost(id: string, input: UpdatePostInput, creator: string) {
  assertValidId(id);

  const updated = await PostModel.findByIdAndUpdate(
    id,
    { title: input.title, message: input.message, tags: input.tags, creator },
    { new: true }
  );

  if (!updated) {
    throw new AppError(`No post with id: ${id}`, 404, 'POST_NOT_FOUND');
  }

  return updated;
}

export async function deletePost(id: string) {
  assertValidId(id);

  const deleted = await PostModel.findByIdAndDelete(id);

  if (!deleted) {
    throw new AppError(`No post with id: ${id}`, 404, 'POST_NOT_FOUND');
  }
}

export async function toggleLike(id: string, userId: string) {
  const post = await getPost(id);
  const alreadyLiked = post.likes.includes(userId);

  post.likes = alreadyLiked ? post.likes.filter((likeId) => likeId !== userId) : [...post.likes, userId];

  return PostModel.findByIdAndUpdate(id, { likes: post.likes }, { new: true });
}

export async function addComment(id: string, value: string) {
  const post = await getPost(id);
  post.comments.push(value);

  return PostModel.findByIdAndUpdate(id, { comments: post.comments }, { new: true });
}
```

Create `server/src/controllers/post.controller.ts`:

```ts
import { Response } from 'express';
import { catchAsync } from '../utils/catchAsync';
import { AuthenticatedRequest } from '../middleware/auth';
import * as postService from '../services/post.service';
import { AppError } from '../errors/AppError';

export const getPosts = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  const page = Number(req.query.page) || 1;
  res.status(200).json(await postService.getPosts(page));
});

export const getPostsBySearch = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  const searchQuery = String(req.query.searchQuery ?? '');
  const tags = String(req.query.tags ?? '').split(',').filter(Boolean);
  res.status(200).json({ data: await postService.searchPosts(searchQuery, tags) });
});

export const getPostsByCreator = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  const name = String(req.query.name ?? '');
  res.status(200).json({ data: await postService.getPostsByCreator(name) });
});

export const getPost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json(await postService.getPost(req.params.id));
});

export const createPost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.userId) throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  res.status(201).json(await postService.createPost(req.body, req.userId));
});

export const updatePost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.userId) throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  res.status(200).json(await postService.updatePost(req.params.id, req.body, req.userId));
});

export const deletePost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  await postService.deletePost(req.params.id);
  res.status(200).json({ message: 'Post deleted successfully.' });
});

export const likePost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  if (!req.userId) throw new AppError('Authentication required', 401, 'UNAUTHENTICATED');
  res.status(200).json(await postService.toggleLike(req.params.id, req.userId));
});

export const commentPost = catchAsync(async (req: AuthenticatedRequest, res: Response) => {
  res.status(200).json(await postService.addComment(req.params.id, req.body.value));
});
```

Create `server/src/routes/post.routes.ts`:

```ts
import { Router } from 'express';
import { auth } from '../middleware/auth';
import { validateBody } from '../middleware/validate';
import { createPostSchema, updatePostSchema, commentSchema } from '../schemas/post.schema';
import * as postController from '../controllers/post.controller';

const router = Router();

router.get('/creator', postController.getPostsByCreator);
router.get('/search', postController.getPostsBySearch);
router.get('/', postController.getPosts);
router.get('/:id', postController.getPost);

router.post('/', auth, validateBody(createPostSchema), postController.createPost);
router.patch('/:id', auth, validateBody(updatePostSchema), postController.updatePost);
router.delete('/:id', auth, postController.deletePost);
router.patch('/:id/likePost', auth, postController.likePost);
router.post('/:id/commentPost', validateBody(commentSchema), postController.commentPost);

export default router;
```

Modify `server/src/app.ts` — bump the body size limit (image payloads are larger than 1mb) and mount the post routes:

```ts
import express from 'express';
import cors from 'cors';
import { errorHandler } from './middleware/errorHandler';
import userRoutes from './routes/user.routes';
import postRoutes from './routes/post.routes';

export function buildApp() {
  const app = express();

  app.use(cors());
  app.use(express.json({ limit: '30mb' }));
  app.use(express.urlencoded({ limit: '30mb', extended: true }));

  app.get('/', (_req, res) => {
    res.send('APP IS RUNNING!');
  });

  app.use('/user', userRoutes);
  app.use('/posts', postRoutes);

  app.use(errorHandler);

  return app;
}
```

Delete `server/controllers/posts.js` and `server/routes/posts.js` (superseded).

- [ ] **Step 4: Run the test to verify it passes**

Run: `cd server && npx vitest run tests/post.routes.test.ts`
Expected: PASS (9 tests)

- [ ] **Step 5: Run the full test suite to check for regressions**

Run: `cd server && npm test`
Expected: PASS (all tests from Tasks 1–8)

- [ ] **Step 6: Commit**

```bash
git add server/src/services/post.service.ts server/src/controllers/post.controller.ts server/src/routes/post.routes.ts server/src/app.ts server/tests/post.routes.test.ts
git rm server/controllers/posts.js server/routes/posts.js
git commit -m "feat(server): rebuild post CRUD/search/likes/comments as TypeScript, fix malformed-id 500 bug"
```

---

### Task 9: Entry point, DB connection, and legacy cleanup

**Files:**
- Create: `server/src/config/db.ts`
- Create: `server/src/index.ts`
- Delete: `server/index.js`

**Interfaces:**
- Consumes: `buildApp` (Task 2/5/8), `env` (Task 1).
- Produces: `connectDb(): Promise<void>` — connects Mongoose using `env.MONGO_URI`. The `index.ts` entry point is what `npm run dev`/`npm start` execute; nothing later imports from it.

- [ ] **Step 1: Implement the DB connection module and entry point**

Create `server/src/config/db.ts`:

```ts
import mongoose from 'mongoose';
import { env } from './env';

export async function connectDb() {
  await mongoose.connect(env.MONGO_URI);
}
```

Create `server/src/index.ts`:

```ts
import { buildApp } from './app';
import { connectDb } from './config/db';
import { env } from './config/env';

async function main() {
  await connectDb();

  const app = buildApp();
  app.listen(env.PORT, () => {
    console.log(`Server running on port ${env.PORT}`);
  });
}

main().catch((error) => {
  console.error('Failed to start server:', error);
  process.exit(1);
});
```

Delete `server/index.js` (superseded — this was the last remaining legacy JS file; the server is now fully TypeScript under `server/src/`).

- [ ] **Step 2: Run the full test suite**

Run: `cd server && npm test`
Expected: PASS (every test from Tasks 1–9 — this task adds no new automated tests since `index.ts`'s `main()` is a thin wrapper already covered indirectly by `buildApp()` being exercised in every route test)

- [ ] **Step 3: Manually verify the server boots against real infrastructure**

This step needs real credentials the automated suite intentionally doesn't use (a live MongoDB URI and Supabase project) — set them up once and verify manually:

1. Copy `server/.env.example` to `server/.env` and fill in a real `MONGO_URI` (e.g., a free MongoDB Atlas cluster) and `SUPABASE_URL`/`SUPABASE_SERVICE_KEY` (from a Supabase project's Storage settings, with a bucket matching `SUPABASE_BUCKET` created and set to public read).
2. Run: `cd server && npm run dev`
3. Expected: console prints `Server running on port 5000` with no errors.
4. Run: `curl http://localhost:5000/` — expected: `APP IS RUNNING!`
5. Run: `curl -X POST http://localhost:5000/user/signup -H "Content-Type: application/json" -d '{"firstName":"Ada","lastName":"Lovelace","email":"ada@example.com","password":"password123"}'` — expected: a JSON response with `result` and `token`.

- [ ] **Step 4: Commit**

```bash
git add server/src/config/db.ts server/src/index.ts
git rm server/index.js
git commit -m "feat(server): add DB connection and entry point, remove last legacy JS file"
```

## Self-Review Notes

- **Spec coverage:** TypeScript ✓ (Tasks 1–9 all TS), Mongoose v5→v8 / jsonwebtoken v8→v9 ✓ (Task 1 `package.json`), centralized error handler with `{ error: { message, code } }` ✓ (Task 2), Zod validation at route boundaries ✓ (Task 3, used in Tasks 5/8), Supabase Storage replacing base64 ✓ (Task 6, wired in Task 8), layered folder structure ✓ (all tasks), Vitest+Supertest testing ✓ (every task). Google Login and the AI Photo Journal Agent are deliberately out of scope for this plan — they're separate plans that build on this foundation (`user.service.signup/signin`'s token shape and `post.service.searchPosts` are the reuse points called out in Task 5/8's Interfaces).
- **Type consistency:** `AuthenticatedRequest.userId` (Task 4) is the same field name used in Task 5's and Task 8's controllers. `AppError(message, statusCode, code)` constructor order is consistent everywhere it's thrown. `uploadImage(dataUrl: string): Promise<string>` (Task 6) matches its call site in Task 8's `post.service.ts`.
- **No placeholders:** every step has real, runnable code; no task defers logic to "later."
