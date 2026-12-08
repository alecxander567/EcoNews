import cors from 'cors';
import express from 'express';

import { corsOrigins, env } from './config/env';
import { healthRouter } from './modules/health/health.routes';
import { articlesRouter } from './modules/articles/articles.routes';
import { authRouter } from './modules/auth/auth.routes';
import { usersRouter } from './modules/users/users.routes';
import { friendsRouter } from './modules/friends/friends.routes';
import { communitiesRouter } from './modules/communities/communities.routes';
import { messagesRouter } from './modules/messages/messages.routes';
import { challengesRouter } from './modules/challenges/challenges.routes';
import { notificationsRouter } from './modules/notifications/notifications.routes';
import { adminRouter, reportsRouter } from './modules/moderation/moderation.routes';
import { errorMiddleware } from './shared/middleware/error.middleware';
import { notFoundMiddleware } from './shared/middleware/not-found.middleware';
import { globalRateLimiter } from './shared/middleware/rate-limit.middleware';
import { requestContext } from './shared/middleware/request-context.middleware';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  // Only trust forwarded client addresses when explicitly deployed behind a
  // known number of proxies; otherwise a client could spoof its IP.
  app.set('trust proxy', env.TRUST_PROXY);
  app.use(requestContext);
  app.use(cors({ origin: corsOrigins, credentials: env.CORS_ORIGIN !== '*' }));
  app.use(express.json({ limit: '1mb' }));

  // Health probes stay outside the global limiter so orchestrators can poll
  // them regardless of client traffic.
  app.use('/health', healthRouter);
  app.use(`${env.API_PREFIX}/health`, healthRouter);

  app.use(env.API_PREFIX, globalRateLimiter);
  app.use(`${env.API_PREFIX}/articles`, articlesRouter);
  app.use(`${env.API_PREFIX}/auth`, authRouter);
  app.use(`${env.API_PREFIX}/users`, usersRouter);
  app.use(`${env.API_PREFIX}/friends`, friendsRouter);
  app.use(`${env.API_PREFIX}/communities`, communitiesRouter);
  app.use(`${env.API_PREFIX}/conversations`, messagesRouter);
  app.use(`${env.API_PREFIX}/challenges`, challengesRouter);
  app.use(`${env.API_PREFIX}/notifications`, notificationsRouter);
  app.use(`${env.API_PREFIX}/reports`, reportsRouter);
  app.use(`${env.API_PREFIX}/admin`, adminRouter);

  app.use(notFoundMiddleware);
  app.use(errorMiddleware);

  return app;
}
