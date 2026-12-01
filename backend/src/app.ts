import cors from 'cors';
import express from 'express';

import { corsOrigins, env } from './config/env';
import { healthRouter } from './modules/health/health.routes';
import { articlesRouter } from './modules/articles/articles.routes';
import { errorMiddleware } from './shared/middleware/error.middleware';
import { notFoundMiddleware } from './shared/middleware/not-found.middleware';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.use(cors({ origin: corsOrigins, credentials: env.CORS_ORIGIN !== '*' }));
  app.use(express.json({ limit: '1mb' }));

  app.use('/health', healthRouter);
  app.use(`${env.API_PREFIX}/health`, healthRouter);
  app.use(`${env.API_PREFIX}/articles`, articlesRouter);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
