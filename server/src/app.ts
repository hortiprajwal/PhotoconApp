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
