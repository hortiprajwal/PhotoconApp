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
